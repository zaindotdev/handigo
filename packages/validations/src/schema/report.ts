import z from "zod";
import { paginationSchema } from "./common";

export const reportTargetTypeSchema = z.enum([
  "USER",
  "MESSAGE",
  "RATING",
  "SERVICE_REQUEST",
  "TECHNICIAN_PROFILE",
]);

export const reportStatusSchema = z.enum(["OPEN", "UNDER_REVIEW", "RESOLVED", "DISMISSED"]);

export const createReportSchema = z.object({
  targetType: reportTargetTypeSchema,
  targetId: z.string().uuid("Invalid report target"),
  reason: z.enum([
    "HARASSMENT",
    "SPAM",
    "FRAUD",
    "UNSAFE_CONDUCT",
    "MISLEADING_INFORMATION",
    "PRIVACY_VIOLATION",
    "OTHER",
  ]),
  details: z.string().trim().min(10, "Describe the concern in at least 10 characters").max(3000),
});

export const reportIdSchema = z.object({ id: z.string().uuid("Invalid report ID") });

export const reportListSchema = paginationSchema.extend({
  status: reportStatusSchema.optional(),
  targetType: reportTargetTypeSchema.optional(),
});

export const reviewReportSchema = z
  .object({
    status: z.enum(["UNDER_REVIEW", "RESOLVED", "DISMISSED"]),
    resolution: z.string().trim().min(10).max(3000).optional(),
  })
  .superRefine((value, context) => {
    if (["RESOLVED", "DISMISSED"].includes(value.status) && !value.resolution) {
      context.addIssue({
        code: "custom",
        path: ["resolution"],
        message: "A final resolution is required",
      });
    }
  });

export const requestAccountDeletionSchema = z.object({
  confirmation: z.literal("DELETE", {
    error: 'Type "DELETE" to confirm the deletion request',
  }),
});
