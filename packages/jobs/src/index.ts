import type { HandigoEvents } from "@handigo/events";

export const DOMAIN_QUEUE = "handigo-domain-events";
export const EMAIL_QUEUE = "handigo-emails";
export const FILE_QUEUE = "handigo-files";
export const NOTIFICATION_QUEUE = "handigo-notifications";
export const MAINTENANCE_QUEUE = "handigo-maintenance";

export type DomainEventJob = {
  [K in keyof HandigoEvents]: { event: K; payload: HandigoEvents[K] };
}[keyof HandigoEvents];

export type EmailJobData =
  | { type: "email-verification"; to: string; verificationLink: string }
  | { type: "password-reset"; to: string; resetLink: string }
  | { type: "password-changed"; to: string }
  | { type: "technician-approved"; to: string; firstName: string }
  | {
      type: "technician-rejected";
      to: string;
      firstName: string;
      reason: string;
    };

export type NotificationPriority = "default" | "high";

export interface DirectNotificationJobData {
  kind: "direct";
  userId: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, string>;
  channelId: "jobs" | "bids" | "messages" | "verification" | "handigo-updates";
  priority: NotificationPriority;
  ttl: number;
  deduplicationKey: string;
}

export interface BidBatchNotificationJobData {
  kind: "bid-batch";
  userId: string;
  serviceRequestId: string;
  countKey: string;
  windowId: string;
}

export interface PushReceiptNotificationJobData {
  kind: "receipt-check";
  tickets: Array<{ id: string; token: string }>;
}

export type NotificationJobData =
  | DirectNotificationJobData
  | BidBatchNotificationJobData
  | PushReceiptNotificationJobData;

export interface FileUploadJobData {
  localFilePath: string;
  folder: string;
}

export interface FileUploadResult {
  secureUrl: string;
  publicId: string;
}

export type MaintenanceJobData =
  | { type: "expire-bids" }
  | { type: "cleanup-tokens" }
  | { type: "process-account-deletions" }
  | { type: "cleanup-uploads"; directory: string };
