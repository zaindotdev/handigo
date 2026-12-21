import { Prisma, prisma } from "@handigo/db";
import { EventBus } from "@handigo/events";
import { Queue } from "bullmq";
import {
  type DirectNotificationJobData,
  type NotificationJobData,
} from "@handigo/jobs";
import { createWorkerConnection } from "./connection";
import { checkPushReceipts, sendUserPushNotification } from "./push";

const batchRedis = createWorkerConnection();
const receiptQueue = new Queue<NotificationJobData>("handigo-notifications", {
  connection: createWorkerConnection(),
});

type PreferenceCategory =
  | "jobs"
  | "bids"
  | "messages"
  | "payments"
  | "verification"
  | "marketing";

function preferenceCategory(type: string): PreferenceCategory {
  if (type.startsWith("JOB_")) return "jobs";
  if (type.startsWith("BID_")) return "bids";
  if (type.startsWith("MESSAGE_")) return "messages";
  if (type.startsWith("PAYMENT_")) return "payments";
  if (type.startsWith("VERIFICATION_")) return "verification";
  return "marketing";
}

async function processDirectNotification(
  eventBus: EventBus,
  input: DirectNotificationJobData,
) {
  const notification = await prisma.notification.upsert({
    where: { deduplicationKey: input.deduplicationKey },
    create: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
      data: input.data as Prisma.InputJsonValue,
      deduplicationKey: input.deduplicationKey,
    },
    update: {},
  });

  await eventBus.publish("notification.created", {
    notificationId: notification.id,
    userId: notification.userId,
    type: notification.type,
    title: notification.title,
    body: notification.body,
    data: input.data,
    createdAt: notification.createdAt.toISOString(),
  });

  const preferences = await prisma.notificationPreference.findUnique({
    where: { userId: input.userId },
  });
  const category = preferenceCategory(input.type);
  if (preferences && !preferences[category]) return notification;

  const tickets = await sendUserPushNotification({
    userId: input.userId,
    notificationId: notification.id,
    type: input.type,
    title: input.title,
    body: input.body,
    data: input.data,
    channelId: input.channelId,
    priority: input.priority,
    ttl: input.ttl,
  });
  if (tickets.length) {
    await receiptQueue.add(
      "receipt-check",
      { kind: "receipt-check", tickets },
      {
        delay: 15 * 60_000,
        attempts: 5,
        backoff: { type: "exponential", delay: 30_000 },
        removeOnComplete: true,
      },
    );
  }
  return notification;
}

export async function processNotification(
  eventBus: EventBus,
  input: NotificationJobData,
) {
  if (input.kind === "direct") {
    return processDirectNotification(eventBus, input);
  }
  if (input.kind === "receipt-check") {
    await checkPushReceipts(input.tickets);
    return null;
  }

  const rawCount = await batchRedis.getdel(input.countKey);
  const count = Number(rawCount ?? 0);
  if (count <= 0) return null;
  const plural = count === 1 ? "bid" : "bids";
  return processDirectNotification(eventBus, {
    kind: "direct",
    userId: input.userId,
    type: "BID_BATCHED",
    title: `${count} more ${plural} received`,
    body: `More professionals sent bids on your job.`,
    data: {
      role: "CUSTOMER",
      jobId: input.serviceRequestId,
      url: `/(customer)/requests/${input.serviceRequestId}`,
    },
    channelId: "bids",
    priority: "high",
    ttl: 60 * 60,
    deduplicationKey: `bid-batch-${input.serviceRequestId}-${input.windowId}`,
  });
}

export async function closeNotificationResources() {
  batchRedis.disconnect();
  await receiptQueue.close();
}
