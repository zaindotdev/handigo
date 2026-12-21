import { Queue, QueueEvents } from "bullmq";
import IORedis from "ioredis";
import type { HandigoEvents } from "@handigo/events";
import {
  DOMAIN_QUEUE,
  EMAIL_QUEUE,
  FILE_QUEUE,
  NOTIFICATION_QUEUE,
  type DomainEventJob,
  type EmailJobData,
  type FileUploadJobData,
  type FileUploadResult,
  type NotificationJobData,
} from "./index";

function redisUrl(): string {
  const value = process.env.REDIS_URL;
  if (!value) throw new Error("Missing required environment variable: REDIS_URL");
  return value;
}

const connection = new IORedis(redisUrl(), { maxRetriesPerRequest: null });
const eventConnection = new IORedis(redisUrl(), { maxRetriesPerRequest: null });

const defaultJobOptions = {
  attempts: 5,
  backoff: { type: "exponential" as const, delay: 1_000 },
  removeOnComplete: { age: 3_600, count: 5_000 },
  removeOnFail: { age: 7 * 24 * 3_600, count: 10_000 },
};

const domainQueue = new Queue<DomainEventJob>(DOMAIN_QUEUE, {
  connection,
  defaultJobOptions,
});
const emailQueue = new Queue<EmailJobData>(EMAIL_QUEUE, {
  connection,
  defaultJobOptions,
});
const fileQueue = new Queue<FileUploadJobData, FileUploadResult>(FILE_QUEUE, {
  connection,
  defaultJobOptions: { ...defaultJobOptions, attempts: 3 },
});
const notificationQueue = new Queue<NotificationJobData>(NOTIFICATION_QUEUE, {
  connection,
  defaultJobOptions,
});
const fileEvents = new QueueEvents(FILE_QUEUE, { connection: eventConnection });

export async function enqueueDomainEvent<K extends keyof HandigoEvents>(
  event: K,
  payload: HandigoEvents[K],
): Promise<void> {
  await domainQueue.add(event, { event, payload } as DomainEventJob);
}

export async function enqueueEmail(data: EmailJobData): Promise<void> {
  await emailQueue.add(data.type, data);
}

export async function enqueueNotification(
  data: NotificationJobData,
): Promise<void> {
  const name = data.kind === "direct" ? "send" : data.kind;
  await notificationQueue.add(name, data, {
    jobId:
      data.kind === "direct"
        ? data.deduplicationKey
        : data.kind === "bid-batch"
          ? `bid-batch-${data.serviceRequestId}-${data.windowId}`
          : undefined,
  });
}

export async function enqueueFileUpload(
  data: FileUploadJobData,
): Promise<FileUploadResult> {
  const job = await fileQueue.add("upload", data);
  await fileEvents.waitUntilReady();
  return job.waitUntilFinished(fileEvents, 120_000);
}

export async function closeJobClient(): Promise<void> {
  await Promise.all([
    domainQueue.close(),
    emailQueue.close(),
    fileQueue.close(),
    notificationQueue.close(),
    fileEvents.close(),
  ]);
  connection.disconnect();
  eventConnection.disconnect();
}
