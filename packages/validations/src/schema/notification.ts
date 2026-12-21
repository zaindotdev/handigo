// notification.ts

import z from "zod";

export const notificationIdSchema = z.object({
  id: z.string().uuid(),
});

export const notificationListSchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const markNotificationReadSchema = z.object({
  id: z.string().uuid(),
});

export const registerPushTokenSchema = z.object({
  token: z
    .string()
    .trim()
    .regex(/^Expo(nent)?PushToken\[[^\]]+\]$/, "Invalid Expo push token"),
  platform: z.enum(["android", "ios", "web"]),
  deviceId: z.string().trim().min(8).max(200),
  appVersion: z.string().trim().min(1).max(50),
  role: z.enum(["CUSTOMER", "TECHNICIAN"]),
});

export const unregisterPushTokenSchema = z.object({
  token: registerPushTokenSchema.shape.token,
});

export const notificationPreferenceSchema = z
  .object({
    jobs: z.boolean().optional(),
    bids: z.boolean().optional(),
    messages: z.boolean().optional(),
    payments: z.boolean().optional(),
    verification: z.boolean().optional(),
    marketing: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "At least one preference is required");

export const notificationTestSchema = z.object({
  type: z.enum(["jobs", "bids", "messages", "payments", "verification", "general"]),
});
