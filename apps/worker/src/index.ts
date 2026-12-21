import "./env";
import { Queue, Worker, type Job } from "bullmq";
import path from "node:path";
import { createHash } from "node:crypto";
import { prisma, pool } from "@handigo/db";
import { EventBus } from "@handigo/events";
import {
  DOMAIN_QUEUE,
  EMAIL_QUEUE,
  FILE_QUEUE,
  MAINTENANCE_QUEUE,
  NOTIFICATION_QUEUE,
  type DomainEventJob,
  type EmailJobData,
  type FileUploadJobData,
  type FileUploadResult,
  type MaintenanceJobData,
  type NotificationJobData,
} from "@handigo/jobs";
import { appLogger as logger } from "logger";
import { createWorkerConnection, closeWorkerConnections } from "./connection";
import { closeDomainResources, processDomainEvent } from "./domain";
import { sendQueuedEmail } from "./email";
import { processMaintenance } from "./maintenance";
import {
  closeNotificationResources,
  processNotification,
} from "./notification";

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required environment variable: ${key}`);
  return value;
}

const cloudinaryCloudName = requireEnv("CLOUDINARY_CLOUD_NAME");
const cloudinaryApiKey = requireEnv("CLOUDINARY_API_KEY");
const cloudinaryApiSecret = requireEnv("CLOUDINARY_API_SECRET");

async function uploadToCloudinary(
  localFilePath: string,
  folder: string,
): Promise<FileUploadResult> {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signatureParams = {
    folder,
    timestamp,
    unique_filename: "true",
    use_filename: "true",
  };
  const signatureBase = Object.entries(signatureParams)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  const signature = createHash("sha1")
    .update(`${signatureBase}${cloudinaryApiSecret}`)
    .digest("hex");

  const file = Bun.file(localFilePath);
  if (!(await file.exists())) {
    throw new Error(`Upload file does not exist: ${localFilePath}`);
  }

  const form = new FormData();
  form.append("file", new File([await file.arrayBuffer()], file.name ?? "upload"));
  form.append("api_key", cloudinaryApiKey);
  form.append("timestamp", timestamp);
  form.append("folder", folder);
  form.append("use_filename", "true");
  form.append("unique_filename", "true");
  form.append("signature", signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudinaryCloudName}/auto/upload`,
    { method: "POST", body: form },
  );
  const payload = (await response.json()) as {
    secure_url?: string;
    public_id?: string;
    error?: { message?: string };
  };

  if (!response.ok || !payload.secure_url || !payload.public_id) {
    throw new Error(
      payload.error?.message ||
        `Cloudinary upload failed with status ${response.status}`,
    );
  }

  return { secureUrl: payload.secure_url, publicId: payload.public_id };
}

const eventBus = new EventBus(requireEnv("REDIS_URL"));
const maintenanceQueue = new Queue<MaintenanceJobData>(MAINTENANCE_QUEUE, {
  connection: createWorkerConnection(),
});
const workers = [
  new Worker<DomainEventJob>(
    DOMAIN_QUEUE,
    (job) => processDomainEvent(eventBus, job.data),
    {
      connection: createWorkerConnection(),
      concurrency: 20,
    },
  ),
  new Worker<EmailJobData>(EMAIL_QUEUE, (job) => sendQueuedEmail(job.data), {
    connection: createWorkerConnection(),
    concurrency: 5,
  }),
  new Worker<NotificationJobData>(
    NOTIFICATION_QUEUE,
    (job) => processNotification(eventBus, job.data),
    { connection: createWorkerConnection(), concurrency: 25 },
  ),
  new Worker<FileUploadJobData, FileUploadResult>(
    FILE_QUEUE,
    async (job: Job<FileUploadJobData>) => {
      const result = await uploadToCloudinary(
        job.data.localFilePath,
        job.data.folder,
      );
      await Bun.file(job.data.localFilePath)
        .delete()
        .catch(() => undefined);
      return result;
    },
    { connection: createWorkerConnection(), concurrency: 4 },
  ),
  new Worker<MaintenanceJobData>(
    MAINTENANCE_QUEUE,
    (job) => processMaintenance(eventBus, job.data),
    { connection: createWorkerConnection(), concurrency: 1 },
  ),
];

await Promise.all([
  maintenanceQueue.upsertJobScheduler(
    "expire-bids",
    { every: 60_000 },
    { name: "expire-bids", data: { type: "expire-bids" } },
  ),
  maintenanceQueue.upsertJobScheduler(
    "cleanup-tokens",
    { every: 60 * 60_000 },
    { name: "cleanup-tokens", data: { type: "cleanup-tokens" } },
  ),
  maintenanceQueue.upsertJobScheduler(
    "process-account-deletions",
    { every: 60 * 60_000 },
    {
      name: "process-account-deletions",
      data: { type: "process-account-deletions" },
    },
  ),
  maintenanceQueue.upsertJobScheduler(
    "cleanup-uploads",
    { every: 6 * 60 * 60_000 },
    {
      name: "cleanup-uploads",
      data: {
        type: "cleanup-uploads",
        directory:
          process.env.UPLOAD_TMP_DIR ||
          (process.env.NODE_ENV === "production"
            ? "/app/apps/http/tmp/uploads"
            : path.resolve(process.cwd(), "../http/tmp/uploads")),
      },
    },
  ),
]);

const heartbeat = setInterval(() => logger.info("Worker heartbeat"), 60_000);
heartbeat.unref();

for (const worker of workers) {
  worker.on("error", () => {
    logger.error("Fatal worker error");
    process.exit(1);
  });
  worker.on("completed", (job) => {
    logger.info("Worker job completed", {
      queue: worker.name,
      jobId: job.id,
      name: job.name,
    });
  });
  worker.on("failed", (job, error) => {
    logger.error("Worker job failed", {
      queue: worker.name,
      jobId: job?.id,
      name: job?.name,
      error:
        error instanceof Error
          ? { message: error.message, stack: error.stack }
          : error,
    });
    if (
      worker.name === FILE_QUEUE &&
      job &&
      job.attemptsMade >= (job.opts.attempts ?? 1)
    ) {
      const fileJob = job as Job<FileUploadJobData>;
      void Bun.file(fileJob.data.localFilePath)
        .delete()
        .catch(() => undefined);
    }
  });
}

await prisma.$connect();
logger.info("Handigo worker started", {
  queues: workers.map((worker) => worker.name),
});

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received, stopping workers`);
  clearInterval(heartbeat);
  const timeout = setTimeout(() => {
    logger.error("Worker shutdown timed out");
    process.exit(1);
  }, 30_000);
  timeout.unref();
  await Promise.all(workers.map((worker) => worker.close()));
  await Promise.all([closeDomainResources(), closeNotificationResources(), maintenanceQueue.close()]);
  await eventBus.disconnect();
  await closeWorkerConnections();
  await prisma.$disconnect();
  await pool.end();
  clearTimeout(timeout);
  logger.info("Worker shutdown complete");
  process.exit(0);
}

process.once("SIGTERM", () => void shutdown("SIGTERM"));
process.once("SIGINT", () => void shutdown("SIGINT"));
