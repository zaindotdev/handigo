// service.ts

import z from "zod";

export const createServiceCategorySchema = z.object({
  name: z.string().trim().min(2, "Service name is required").max(100),

  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters")
    .max(500),
});

export const updateServiceCategorySchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),

    description: z.string().trim().min(10).max(500).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided to update",
  });

export type CreateServiceCategoryInput = z.infer<
  typeof createServiceCategorySchema
>;
export type UpdateServiceCategoryInput = z.infer<typeof updateServiceCategorySchema>;
