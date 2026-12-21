// dispute.ts

import z from "zod";
import { paginationSchema } from "./common";

export const disputeStatusSchema = z.enum([
  "OPEN",
  "UNDER_REVIEW",
  "RESOLVED",
  "REJECTED",
  "CANCELLED",
]);

export const createDisputeSchema = z.object({
  serviceRequestId: z.string().uuid(),

  reason: z
    .string()
    .trim()
    .min(10, "Please provide more details about the dispute")
    .max(5000),
});

export const resolveDisputeSchema = z.object({
  status: z.enum([
    "RESOLVED",
    "REJECTED",
    "CANCELLED",
  ]),

  resolution: z
    .string()
    .trim()
    .min(10)
    .max(5000),
});

export const reviewDisputeSchema = z.object({
  status: z.literal("UNDER_REVIEW"),
});

export const disputeIdSchema = z.object({
  id: z.string().uuid("Invalid dispute ID"),
});

export const disputeListSchema = paginationSchema.extend({
  status: disputeStatusSchema.optional(),
});
