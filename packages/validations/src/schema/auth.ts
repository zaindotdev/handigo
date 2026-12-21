// auth.ts

import z from "zod";
import { emailSchema, passwordSchema, nameSchema } from "./common";

export const roleSchema = z.enum(["CUSTOMER", "TECHNICIAN", "ADMIN"]);

export const registerRoleSchema = z.enum(["CUSTOMER", "TECHNICIAN"]);

export const authProviderSchema = z.enum([
  "EMAIL",
  "APPLE",
  "GOOGLE",
  "FACEBOOK",
  "GITHUB",
]);

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  firstName: nameSchema,
  lastName: nameSchema,
  role: registerRoleSchema,
  authProvider: z.literal("EMAIL").default("EMAIL"),
  acceptTerms: z.literal(true, {
    error: "You must accept the Terms and Privacy Policy",
  }),
  ageConfirmed: z.literal(true, {
    error: "You must confirm that you are at least 18 years old",
  }),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

export const socialAuthProviderSchema = z.enum(["apple", "google", "facebook"]);

export const socialAuthStartSchema = z
  .object({
    role: registerRoleSchema.default("CUSTOMER"),
    intent: z.enum(["login", "register"]).default("login"),
    client: z.enum(["web", "mobile"]).default("web"),
    acceptTerms: z.coerce.boolean().default(false),
    ageConfirmed: z.coerce.boolean().default(false),
    redirect: z
      .string()
      .max(2048)
      .refine(
        (value) => value.startsWith("/") && !value.startsWith("//"),
        "Redirect must be a local path",
      )
      .default(""),
  })
  .superRefine((value, context) => {
    if (value.intent === "register" && !value.acceptTerms) {
      context.addIssue({
        code: "custom",
        path: ["acceptTerms"],
        message: "You must accept the Terms and Privacy Policy",
      });
    }
    if (value.intent === "register" && !value.ageConfirmed) {
      context.addIssue({
        code: "custom",
        path: ["ageConfirmed"],
        message: "You must confirm that you are at least 18 years old",
      });
    }
  });

export const socialAuthExchangeSchema = z.object({
  code: z.string().trim().min(1, "Login code is required"),
});

const appleNativeAuthStartBaseSchema = z.object({
  role: z.enum(["CUSTOMER", "TECHNICIAN"]),
  intent: z.enum(["login", "register"]),
  acceptTerms: z.boolean().default(false),
  ageConfirmed: z.boolean().default(false),
});

const requireRegistrationConsent = (
  value: z.infer<typeof appleNativeAuthStartBaseSchema>,
  context: z.RefinementCtx,
) => {
  if (value.intent === "register" && !value.acceptTerms) {
    context.addIssue({
      code: "custom",
      path: ["acceptTerms"],
      message: "You must accept the Terms and Privacy Policy",
    });
  }
  if (value.intent === "register" && !value.ageConfirmed) {
    context.addIssue({
      code: "custom",
      path: ["ageConfirmed"],
      message: "You must confirm that you are at least 18 years old",
    });
  }
};

export const appleNativeAuthStartSchema =
  appleNativeAuthStartBaseSchema.superRefine(requireRegistrationConsent);

export const appleNativeAuthSchema = appleNativeAuthStartBaseSchema
  .extend({
    identityToken: z.string().min(1, "Apple identity token is required"),
    nonce: z.string().min(32, "Invalid Apple authentication nonce").max(256),
    firstName: z.string().trim().max(100).optional(),
    lastName: z.string().trim().max(100).optional(),
  })
  .superRefine(requireRegistrationConsent);

export const requestPasswordResetSchema = z.object({
  email: emailSchema,
});

export const confirmPasswordResetSchema = z.object({
  token: z.string().trim().min(1, "Token is required"),
  newPassword: passwordSchema,
});

export const changePasswordSchema = z
  .object({
    currentPassword: passwordSchema,
    newPassword: passwordSchema,
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "New password must be different from current password",
    path: ["newPassword"],
  });

export const updateAccountSchema = z
  .object({
    firstName: nameSchema.optional(),
    lastName: nameSchema.optional(),
    email: emailSchema.optional(),
    hadOnboarded: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided to update",
  });

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(1, "Token is required"),
});
