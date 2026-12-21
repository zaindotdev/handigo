// address.ts

import z from "zod";

export const addressSchema = z.object({
  street: z.string().trim().min(1, "Street is required").max(200),
  city: z.string().trim().min(1, "City is required").max(100),
  state: z.string().trim().min(1, "State is required").max(100),
  zipCode: z.string().trim().min(1, "Zip code is required").max(20),
  country: z.string().trim().min(1, "Country is required").max(100),
});

export const updateAddressSchema = addressSchema.partial();

export const createUserAddressSchema = addressSchema.extend({
  label: z.string().trim().min(1, "Address label is required").max(40),
});

export const updateUserAddressSchema = createUserAddressSchema.partial();

export const userAddressIdSchema = z.object({
  id: z.string().uuid("Invalid address ID"),
});
