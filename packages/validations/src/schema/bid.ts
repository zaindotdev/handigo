// bid.ts

import z from "zod";
import { paginationSchema } from "./common";
export const bidStatusSchema = z.enum([
  "PENDING",
  "ACCEPTED",
  "REJECTED",
]);

export const createBidSchema = z.object({
  amount: z
    .number()
    .positive("Bid amount must be greater than zero")
    .max(99999999),

  message: z
    .string()
    .trim()
    .max(2000, "Message must not exceed 2000 characters")
    .optional(),

  expiresInHours: z.number().int().min(1).max(72).optional().default(24),
});

export const updateBidSchema = z
  .object({
    amount: z.number().positive().max(99999999).optional(),

    message: z.string().trim().max(2000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided to update",
  });

export const bidIdSchema = z.object({
  id: z.string().uuid(),
});

export const bidListSchema = paginationSchema.extend({
  serviceRequestId: z.string().uuid().optional(),
  status: bidStatusSchema.optional(),
});

export const acceptBidSchema = z.object({
  bidId: z.string().uuid("Invalid bid ID"),
});
