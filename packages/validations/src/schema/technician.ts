import z from "zod";
import { addressSchema } from "./address";
import {
  coordinatesSchema,
  nonNegativeIntSchema,
  phoneSchema,
} from "./common";

export const createTechnicianProfileSchema = z.object({
  bio: z
    .string()
    .trim()
    .min(20, "Bio must be at least 20 characters")
    .max(1000, "Bio must not exceed 1000 characters"),

  experienceYears: nonNegativeIntSchema.max(
    60,
    "Experience cannot exceed 60 years",
  ),

  serviceRadiusInKm: z
    .number()
    .positive()
    .max(500, "Service radius cannot exceed 500 km"),

  availabilityStatus: z.boolean().default(false),
  phone: phoneSchema.optional(),

  address: addressSchema,

  currentLocation: coordinatesSchema.optional(),

  serviceIds: z
    .array(z.string().uuid())
    .min(1, "At least one service is required"),
});

export const updateTechnicianProfileSchema = z
  .object({
    bio: z.string().trim().min(20).max(1000).optional(),

    experienceYears: nonNegativeIntSchema.max(60).optional(),

    serviceRadiusInKm: z.number().positive().max(500).optional(),

    availabilityStatus: z.boolean().optional(),

    phone: phoneSchema.nullable().optional(),

    address: addressSchema.partial().optional(),

    currentLocation: coordinatesSchema.optional(),

    serviceIds: z.array(z.string().uuid()).min(1).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided to update",
  });

export type CreateTechnicianProfileInput = z.infer<
  typeof createTechnicianProfileSchema
>;
export type UpdateTechnicianProfileInput = z.infer<
  typeof updateTechnicianProfileSchema
>;
