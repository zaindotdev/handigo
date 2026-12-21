import z from "zod";

export const createRatingSchema = z
  .object({
    serviceRequestId: z.string().uuid("Invalid service request id"),
    revieweeId: z.string().uuid("Invalid professional id"),
    rating: z
      .number()
      .int()
      .min(1, "Rating must be at least 1")
      .max(5, "Rating cannot exceed 5"),
    feedback: z.string().trim().max(2000).optional(),
  })
  .strict();

export const ratingServiceRequestIdSchema = z.object({
  serviceRequestId: z.string().uuid("Invalid service request id"),
});

export type CreateRatingInput = z.infer<typeof createRatingSchema>;
