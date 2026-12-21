// customer.ts

import z from "zod";
import { addressSchema } from "./address";
import { coordinatesSchema, phoneSchema } from "./common";

export const createCustomerProfileSchema = z.object({
  phone: phoneSchema,
  address: addressSchema,
  location: coordinatesSchema.optional(),
});

export const updateCustomerProfileSchema = z
  .object({
    phone: phoneSchema.optional(),
    address: addressSchema.partial().optional(),
    location: coordinatesSchema.optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: "At least one field must be provided to update",
    },
  );

export type CreateCustomerProfileInput = z.infer<
  typeof createCustomerProfileSchema
>;

export type UpdateCustomerProfileInput = z.infer<
  typeof updateCustomerProfileSchema
>;