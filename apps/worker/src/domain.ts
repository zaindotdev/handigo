import { Queue } from "bullmq";
import { prisma } from "@handigo/db";
import { EventBus, type HandigoEvents } from "@handigo/events";
import {
  NOTIFICATION_QUEUE,
  type DirectNotificationJobData,
  type DomainEventJob,
  type NotificationJobData,
} from "@handigo/jobs";
import { createWorkerConnection } from "./connection";

interface NearbyTechnician {
  userId: string;
}

const notificationQueue = new Queue<NotificationJobData>(NOTIFICATION_QUEUE, {
  connection: createWorkerConnection(),
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: "exponential", delay: 1_000 },
    removeOnComplete: { age: 3_600, count: 5_000 },
    removeOnFail: { age: 604_800, count: 10_000 },
  },
});
const bidBatchRedis = createWorkerConnection();

function notification(
  input: Omit<DirectNotificationJobData, "kind">,
): DirectNotificationJobData {
  return { kind: "direct", ...input };
}

function jobData(
  role: "CUSTOMER" | "TECHNICIAN",
  serviceRequestId: string,
  extra: Record<string, string> = {},
) {
  return {
    role,
    jobId: serviceRequestId,
    ...extra,
  };
}

async function enqueueBidCreated(
  data: HandigoEvents["bid.created"],
): Promise<void> {
  const markerKey = `notifications:bid-window:${data.serviceRequestId}`;
  const countKey = `${markerKey}:count`;
  const proposedWindowId = Date.now().toString(36);
  const result = (await bidBatchRedis.eval(
    `
      if redis.call('EXISTS', KEYS[1]) == 0 then
        redis.call('SET', KEYS[1], ARGV[1], 'PX', ARGV[2])
        redis.call('SET', KEYS[2], '0', 'PX', ARGV[3])
        return {1, ARGV[1], 0, tonumber(ARGV[2])}
      end
      local count = redis.call('INCR', KEYS[2])
      redis.call('PEXPIRE', KEYS[2], ARGV[3])
      return {0, redis.call('GET', KEYS[1]), count, redis.call('PTTL', KEYS[1])}
    `,
    2,
    markerKey,
    countKey,
    proposedWindowId,
    "20000",
    "60000",
  )) as [number, string, number, number];

  const [isFirst, windowId, additionalBidCount, remainingMs] = result;
  if (Number(isFirst) === 1) {
    const direct = notification({
      userId: data.customerUserId,
      type: "BID_NEW",
      title: "New bid received",
      body: "A professional sent a bid on your job.",
      data: jobData("CUSTOMER", data.serviceRequestId, {
        bidId: data.bidId,
        url: `/(customer)/requests/${data.serviceRequestId}`,
      }),
      channelId: "bids",
      priority: "high",
      ttl: 60 * 60,
      deduplicationKey: `bid-created-${data.bidId}`,
    });
    await notificationQueue.add("send", direct, {
      jobId: direct.deduplicationKey,
    });
    return;
  }

  if (Number(additionalBidCount) === 1) {
    await notificationQueue.add(
      "bid-batch",
      {
        kind: "bid-batch",
        userId: data.customerUserId,
        serviceRequestId: data.serviceRequestId,
        countKey,
        windowId,
      },
      {
        delay: Math.max(Number(remainingMs), 250),
        jobId: `bid-batch-${data.serviceRequestId}-${windowId}`,
      },
    );
  }
}

async function notificationsFor(
  event: DomainEventJob,
): Promise<DirectNotificationJobData[]> {
  switch (event.event) {
    case "service-request.created": {
      const data = event.payload;
      const technicians = await prisma.$queryRaw<NearbyTechnician[]>`
        SELECT tp."userId"
        FROM "TechnicianProfile" tp
        INNER JOIN "Verification" v ON v."technicianId" = tp.id
        INNER JOIN "_ServiceCategoryToTechnicianProfile" sc ON sc."B" = tp.id
        WHERE tp."availabilityStatus" = true
          AND v.status = 'APPROVED'
          AND sc."A" = ${data.serviceId}
          AND tp."currentLocation" IS NOT NULL
          AND ST_DWithin(
            tp."currentLocation",
            ST_SetSRID(ST_MakePoint(${data.longitude}, ${data.latitude}), 4326)::geography,
            tp."serviceRadiusInKm" * 1000
          )
      `;
      return technicians.map(({ userId }) =>
        notification({
          userId,
          type: "JOB_NEARBY",
          title: "New job nearby",
          body: "A new job matches your services and working area.",
          data: jobData("TECHNICIAN", data.serviceRequestId, {
            url: `/(technician)/requests/${data.serviceRequestId}`,
          }),
          channelId: "jobs",
          priority: "high",
          ttl: 10 * 60,
          deduplicationKey: `service-request-${data.serviceRequestId}-${userId}`,
        }),
      );
    }
    case "service-request.updated":
      return event.payload.recipientUserIds.map((userId) =>
        notification({
          userId,
          type: "JOB_UPDATED",
          title: "Job details updated",
          body: "A job you bid on has new details.",
          data: jobData("TECHNICIAN", event.payload.serviceRequestId, {
            url: `/(technician)/requests/${event.payload.serviceRequestId}`,
          }),
          channelId: "jobs",
          priority: "default",
          ttl: 24 * 60 * 60,
          deduplicationKey: `service-request-updated-${event.payload.serviceRequestId}-${userId}`,
        }),
      );
    case "service-request.deleted":
      return event.payload.recipientUserIds.map((userId) =>
        notification({
          userId,
          type: "JOB_CANCELLED",
          title: "Job cancelled",
          body: "A job you bid on is no longer available.",
          data: jobData("TECHNICIAN", event.payload.serviceRequestId, {
            url: `/(technician)/requests/${event.payload.serviceRequestId}`,
          }),
          channelId: "jobs",
          priority: "high",
          ttl: 24 * 60 * 60,
          deduplicationKey: `service-request-deleted-${event.payload.serviceRequestId}-${userId}`,
        }),
      );
    case "bid.created":
      return [];
    case "bid.updated":
      return [
        notification({
          userId: event.payload.customerUserId,
          type: "BID_UPDATED",
          title: "Bid updated",
          body: "A professional updated their bid on your job.",
          data: jobData("CUSTOMER", event.payload.serviceRequestId, {
            bidId: event.payload.bidId,
            url: `/(customer)/requests/${event.payload.serviceRequestId}`,
          }),
          channelId: "bids",
          priority: "default",
          ttl: 60 * 60,
          deduplicationKey: `bid-updated-${event.payload.bidId}`,
        }),
      ];
    case "bid.accepted":
      return [
        notification({
          userId: event.payload.technicianUserId,
          type: "BID_ACCEPTED",
          title: "Your bid was accepted",
          body: "The customer chose you for the job.",
          data: jobData("TECHNICIAN", event.payload.serviceRequestId, {
            bidId: event.payload.bidId,
            url: `/(technician)/requests/${event.payload.serviceRequestId}`,
          }),
          channelId: "bids",
          priority: "high",
          ttl: 24 * 60 * 60,
          deduplicationKey: `bid-accepted-${event.payload.bidId}`,
        }),
      ];
    case "bid.rejected":
      return [
        notification({
          userId: event.payload.technicianUserId,
          type: "BID_REJECTED",
          title: "Bid not selected",
          body: "The customer selected another professional this time.",
          data: jobData("TECHNICIAN", event.payload.serviceRequestId, {
            bidId: event.payload.bidId,
            url: `/(technician)/requests/${event.payload.serviceRequestId}`,
          }),
          channelId: "bids",
          priority: "default",
          ttl: 24 * 60 * 60,
          deduplicationKey: `bid-rejected-${event.payload.bidId}`,
        }),
      ];
    case "bid.deleted":
      return [
        notification({
          userId: event.payload.customerUserId,
          type: "BID_WITHDRAWN",
          title: "Bid withdrawn",
          body: "A professional withdrew their bid from your job.",
          data: jobData("CUSTOMER", event.payload.serviceRequestId, {
            bidId: event.payload.bidId,
            url: `/(customer)/requests/${event.payload.serviceRequestId}`,
          }),
          channelId: "bids",
          priority: "default",
          ttl: 60 * 60,
          deduplicationKey: `bid-deleted-${event.payload.bidId}`,
        }),
      ];
    case "message.created": {
      const recipients = await prisma.user.findMany({
        where: { id: { in: event.payload.recipientIds } },
        select: { id: true, role: true },
      });
      return recipients
        .filter(
          (recipient) =>
            recipient.role === "CUSTOMER" || recipient.role === "TECHNICIAN",
        )
        .map((recipient) => {
          const segment =
            recipient.role === "CUSTOMER" ? "customer" : "technician";
          return notification({
            userId: recipient.id,
            type: "MESSAGE_NEW",
            title: "New message",
            body: "You received a new Handigo message.",
            data: {
              role: recipient.role,
              conversationId: event.payload.conversationId,
              messageId: event.payload.messageId,
              url: `/(${segment})/messages/${event.payload.conversationId}`,
            },
            channelId: "messages",
            priority: "high",
            ttl: 24 * 60 * 60,
            deduplicationKey: `message-${event.payload.messageId}-${recipient.id}`,
          });
        });
    }
    case "message.status":
      return [];
    case "conversation.updated":
      return [];
    case "job.completion-requested":
      return [
        notification({
          userId: event.payload.customerUserId,
          type: "JOB_COMPLETION_REQUESTED",
          title: "Confirm job completion",
          body: "Your professional says the work is complete.",
          data: jobData("CUSTOMER", event.payload.serviceRequestId, {
            url: `/(customer)/requests/${event.payload.serviceRequestId}`,
          }),
          channelId: "jobs",
          priority: "high",
          ttl: 24 * 60 * 60,
          deduplicationKey: `job-completion-requested-${event.payload.contractId}`,
        }),
      ];
    case "job.completion-rejected":
      return [
        notification({
          userId: event.payload.technicianUserId,
          type: "JOB_COMPLETION_REJECTED",
          title: "More work requested",
          body: "The customer requested more work before completion.",
          data: jobData("TECHNICIAN", event.payload.serviceRequestId, {
            url: `/(technician)/requests/${event.payload.serviceRequestId}`,
          }),
          channelId: "jobs",
          priority: "high",
          ttl: 24 * 60 * 60,
          deduplicationKey: `job-completion-rejected-${event.payload.contractId}`,
        }),
      ];
    case "job.completed":
      return [
        notification({
          userId: event.payload.customerUserId,
          type: "JOB_COMPLETED",
          title: "Job completed",
          body: "Your job is complete. Thank you for using Handigo.",
          data: jobData("CUSTOMER", event.payload.serviceRequestId, {
            url: `/(customer)/requests/${event.payload.serviceRequestId}`,
          }),
          channelId: "jobs",
          priority: "default",
          ttl: 7 * 24 * 60 * 60,
          deduplicationKey: `job-completed-${event.payload.contractId}-customer`,
        }),
        notification({
          userId: event.payload.technicianUserId,
          type: "JOB_COMPLETED",
          title: "Job completed",
          body: "The customer confirmed that the job is complete.",
          data: jobData("TECHNICIAN", event.payload.serviceRequestId, {
            url: `/(technician)/requests/${event.payload.serviceRequestId}`,
          }),
          channelId: "jobs",
          priority: "default",
          ttl: 7 * 24 * 60 * 60,
          deduplicationKey: `job-completed-${event.payload.contractId}-technician`,
        }),
      ];
    case "notification.created":
      return [];
  }
}

export async function processDomainEvent(
  eventBus: EventBus,
  job: DomainEventJob,
): Promise<void> {
  await eventBus.publish(job.event, job.payload as never);
  if (job.event === "bid.created") {
    await enqueueBidCreated(job.payload);
    return;
  }
  const notifications = await notificationsFor(job);
  if (!notifications.length) return;
  await notificationQueue.addBulk(
    notifications.map((data) => ({
      name: "send",
      data,
      opts: { jobId: data.deduplicationKey },
    })),
  );
}

export async function closeDomainResources(): Promise<void> {
  await notificationQueue.close();
  bidBatchRedis.disconnect();
}
