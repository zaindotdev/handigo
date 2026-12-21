// service-request.ts

import z from "zod";
import { coordinatesSchema, paginationSchema } from "./common";

export const urgencyLevelSchema = z.enum(["LOW", "MEDIUM", "HIGH"]);

export const serviceStatusSchema = z.enum([
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "EXPIRED",
]);

export const createServiceRequestSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, "Title must be at least 5 characters")
    .max(150, "Title must not exceed 150 characters"),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters")
    .max(5000, "Description must not exceed 5000 characters"),
  serviceCategoryId: z.string().uuid("Invalid service category ID"),
  budget: z.number().positive("Budget must be greater than zero").max(99999999),
  urgencyLevel: urgencyLevelSchema,
  jobLocation: coordinatesSchema,
  bidDeadline: z.coerce.date().refine((d) => d > new Date(), {
    message: "Bid deadline must be in the future",
  }),
  imageUrls: z.array(z.string().url("Invalid image URL")).optional(),
});

export const updateServiceRequestSchema = z
  .object({
    title: z.string().trim().min(5).max(150).optional(),
    description: z.string().trim().min(10).max(5000).optional(),
    serviceCategoryId: z.string().uuid().optional(),
    budget: z.number().positive().max(99999999).optional(),
    urgencyLevel: urgencyLevelSchema.optional(),
    jobLocation: coordinatesSchema.optional(),
    bidDeadline: z.coerce.date().optional(),
    imageUrls: z.array(z.string().url("Invalid image URL")).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided to update",
  });

export const serviceRequestIdSchema = z.object({
  id: z.string().uuid(),
});
export const serviceRequestListSchema = paginationSchema.extend({
  status: serviceStatusSchema.optional(),
  serviceCategoryId: z.string().uuid().optional(),
  urgencyLevel: urgencyLevelSchema.optional(),
});

export const nearbyServiceRequestSchema = paginationSchema.extend({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  radiusKm: z.coerce.number().positive().max(500).default(25),
  serviceCategoryId: z.string().uuid().optional(),
  urgencyLevel: urgencyLevelSchema.optional(),
});
export type CreateServiceRequestInput = z.infer<
  typeof createServiceRequestSchema
>;
export type UpdateServiceRequestInput = z.infer<
  typeof updateServiceRequestSchema
>;
