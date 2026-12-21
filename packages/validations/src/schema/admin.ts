// admin.ts

import z from "zod";
import { paginationSchema } from "./common";

export const updateUserStatusSchema = z.object({
  status: z.enum([
    "ACTIVE",
    "SUSPENDED",
    "DEACTIVATED",
  ]),
});

export const updateUserRoleSchema = z.object({
  role: z.enum([
    "CUSTOMER",
    "TECHNICIAN",
    "ADMIN",
  ]),
});

export const adminUserListSchema = paginationSchema.extend({
  query: z.string().trim().max(100).optional(),
  role: z.enum(["CUSTOMER", "TECHNICIAN", "ADMIN"]).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED", "DEACTIVATED"]).optional(),
});

export const adminVerificationListSchema = paginationSchema.extend({
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
});

export const adminIdSchema = z.object({
  id: z.string().uuid("Invalid ID"),
});

export const reviewVerificationByIdSchema = z
  .object({
    status: z.enum(["APPROVED", "REJECTED"]),
    reason: z.string().trim().max(2000).optional(),
  })
  .refine((value) => value.status !== "REJECTED" || Boolean(value.reason), {
    message: "A rejection reason is required",
    path: ["reason"],
  });
