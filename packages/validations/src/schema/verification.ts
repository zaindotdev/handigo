// verification.ts

import z from "zod";

export const verificationStatusSchema = z.enum([
  "PENDING",
  "APPROVED",
  "REJECTED",
]);

export const submitVerificationSchema = z.object({
  documentUrls: z
    .array(z.string().url("Invalid document URL"))
    .min(1, "At least one verification document is required")
    .max(10),
});

export const reviewVerificationSchema = z
  .object({
    status: z.enum(["APPROVED", "REJECTED"]),

    rejectionReason: z
      .string()
      .trim()
      .max(1000)
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.status === "REJECTED" &&
      !data.rejectionReason
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Rejection reason is required",
        path: ["rejectionReason"],
      });
    }
  });