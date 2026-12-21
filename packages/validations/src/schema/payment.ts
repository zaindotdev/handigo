// payment.ts

import z from "zod";

export const paymentStatusSchema = z.enum([
  "PENDING",
  "AUTHORIZED",
  "HELD",
  "RELEASED",
  "REFUNDED",
  "FAILED",
  "CANCELLED",
]);

export const createPaymentSchema = z.object({
  serviceRequestId: z.string().uuid(),

  amount: z
    .number()
    .positive()
    .max(99999999),
});

export const paymentIdSchema = z.object({
  id: z.string().uuid(),
});