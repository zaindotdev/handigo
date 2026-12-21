import { z } from "zod";
import { api } from "@/lib/api";
import {
  clearSession,
  setSession,
  type Session,
  type AccountType,
} from "@/lib/session";
import { MutationResult, authHeaders, unwrap } from "./helper";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const emailField = z
  .string()
  .email("Enter a valid email address.")
  .regex(EMAIL_RE, "Enter a valid email address.");
const passwordField = z
  .string()
  .min(8, "Password must be at least 8 characters.");

// Matches the SafeUser shape returned by the backend — keep in sync with AuthService's SafeUser
export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: "CUSTOMER" | "TECHNICIAN" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
  hadOnboarded: boolean;
  authProvider: "APPLE" | "GOOGLE" | "FACEBOOK" | "GITHUB" | "EMAIL";
  createdAt: string;
  updatedAt: string;
}

// TODO: Session.accountType currently only supports "customer" | "technician".
// If ADMIN users can log in through this same flow, extend AccountType in
// session.ts to include "admin" — this cast is a stopgap until that's decided.
function roleToAccountType(role: AuthUser["role"]): AccountType {
  return role.toLowerCase() as AccountType;
}

/* ───────────────────────────── Login ───────────────────────────── */

const loginSchema = z.object({
  email: emailField,
  password: passwordField,
  rememberMe: z.boolean(),
});

export type LoginValues = z.infer<typeof loginSchema>;

export const LoginMutation = async (
  values: LoginValues,
): Promise<MutationResult<{ user: AuthUser; accessToken: string }>> => {
  const parsed = loginSchema.safeParse(values);
  if (!parsed.success) {
    return { success: false, errors: parsed.error.flatten().fieldErrors };
  }

  const { email, password, rememberMe } = parsed.data;
  const result = await unwrap<{ user: AuthUser; accessToken: string }>(
    api.post(
      "/auth/login",
      { email, password, rememberMe },
      { withCredentials: true },
    ),
  );

  if (result.success) {
    setSession({
      accessToken: result.data.accessToken,
      accountType: roleToAccountType(result.data.user.role),
    });
  }

  return result;
};

export const SocialLoginExchangeMutation = async (
  code: string,
): Promise<MutationResult<{ user: AuthUser; accessToken: string }>> => {
  const result = await unwrap<{ user: AuthUser; accessToken: string }>(
    api.post("/auth/oauth/exchange", { code }, { withCredentials: true }),
  );

  if (result.success) {
    setSession({
      accessToken: result.data.accessToken,
      accountType: roleToAccountType(result.data.user.role),
    });
  }

  return result;
};

/* ──────────────────────────── Register ─────────────────────────── */

const registerSchema = z
  .object({
    firstName: z.string().min(1, "First name is required."),
    lastName: z.string().min(1, "Last name is required."),
    email: emailField,
    password: passwordField,
    confirmPassword: z.string(),
    role: z.enum(["CUSTOMER", "TECHNICIAN"], {
      error: "Select whether you are a customer or a technician.",
    }),
    acceptTerms: z.boolean().refine((v) => v === true, {
      message: "You must accept the terms and conditions.",
    }),
    ageConfirmed: z.boolean().refine((v) => v === true, {
      message: "You must confirm that you are at least 18 years old.",
    }),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords don't match.",
    path: ["confirmPassword"],
  });

export type RegisterValues = z.infer<typeof registerSchema>;

export const RegisterMutation = async (
  values: RegisterValues,
): Promise<MutationResult<{ user: AuthUser; accessToken: string }>> => {
  const parsed = registerSchema.safeParse(values);
  if (!parsed.success) {
    return { success: false, errors: parsed.error.flatten().fieldErrors };
  }

  const {
    firstName,
    lastName,
    email,
    password,
    role,
    acceptTerms,
    ageConfirmed,
  } = parsed.data;

  const result = await unwrap<{ user: AuthUser; accessToken: string }>(
    api.post(
      "/auth/register",
      {
        firstName,
        lastName,
        email,
        password,
        role,
        authProvider: "EMAIL",
        acceptTerms,
        ageConfirmed,
      },
      { withCredentials: true },
    ),
  );

  if (result.success) {
    setSession({
      accessToken: result.data.accessToken,
      accountType: roleToAccountType(result.data.user.role),
    });
  }

  return result;
};

/* ─────────────────────────── Logout ────────────────────────────── */
/* Backend deletes the refresh token by value from the httpOnly cookie —
   it doesn't require an access token, so no Authorization header is needed.
   withCredentials ensures the refreshToken cookie is actually sent. */

export const LogoutMutation = async (): Promise<
  MutationResult<{ message: string }>
> => {
  const result = await unwrap<{ message: string }>(
    api.post("/auth/logout", {}, { withCredentials: true }),
  );
  clearSession();
  return result;
};

/* ───────────────────────── Refresh tokens ──────────────────────── */
/* Cookie is httpOnly, so the browser attaches it automatically — no body
   needed. Call this once on app load to mint a fresh access token. */

export const RefreshTokenMutation = async (): Promise<
  MutationResult<{ accessToken: string }>
> => {
  const result = await unwrap<{ accessToken: string }>(
    api.post("/auth/refresh", {}, { withCredentials: true }),
  );

  if (result.success) {
    setSession({
      accessToken: result.data.accessToken,
      // accountType isn't returned by /refresh — preserve whatever
      // was already stored rather than guessing
      accountType:
        (
          JSON.parse(
            localStorage.getItem("session") ?? "{}",
          ) as Partial<Session>
        ).accountType ?? "customer",
    });
  }

  return result;
};

/* ─────────────────────── Request password reset ────────────────── */

const requestPasswordResetSchema = z.object({
  email: emailField,
});

export type RequestPasswordResetValues = z.infer<
  typeof requestPasswordResetSchema
>;

export const RequestPasswordResetMutation = async (
  values: RequestPasswordResetValues,
): Promise<MutationResult<{ message: string }>> => {
  const parsed = requestPasswordResetSchema.safeParse(values);
  if (!parsed.success) {
    return { success: false, errors: parsed.error.flatten().fieldErrors };
  }

  return unwrap<{ message: string }>(
    api.post("/auth/password-reset", parsed.data),
  );
};

/* ─────────────────────── Confirm password reset ────────────────── */

const confirmPasswordResetSchema = z
  .object({
    token: z.string().min(1, "Reset link is missing its token."),
    newPassword: passwordField,
    confirmNewPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmNewPassword, {
    message: "Passwords don't match.",
    path: ["confirmNewPassword"],
  });

export type ConfirmPasswordResetValues = z.infer<
  typeof confirmPasswordResetSchema
>;

export const ConfirmPasswordResetMutation = async (
  values: ConfirmPasswordResetValues,
): Promise<MutationResult<{ message: string }>> => {
  const parsed = confirmPasswordResetSchema.safeParse(values);
  if (!parsed.success) {
    return { success: false, errors: parsed.error.flatten().fieldErrors };
  }

  const { token, newPassword } = parsed.data;
  return unwrap<{ message: string }>(
    api.post("/auth/password-reset/confirm", { token, newPassword }),
  );
};

/* ───────────────────────────── Verify email ─────────────────────── */

export const VerifyEmailMutation = async (
  token: string,
): Promise<MutationResult<{ message: string }>> => {
  if (!token) {
    return {
      success: false,
      errors: { token: ["Verification link is missing its token."] },
    };
  }
  return unwrap<{ message: string }>(api.post("/auth/verify-email", { token }));
};

export const ResendVerificationEmailMutation = async (): Promise<
  MutationResult<{ message: string }>
> => {
  return unwrap<{ message: string }>(
    api.post("/auth/verify-email/resend", {}, { headers: authHeaders() }),
  );
};

/* ─────────────────────────────── Me ────────────────────────────── */
/* AuthController.getMe returns the SafeUser object directly — not wrapped
   in { user: ... } — so the resolved data IS the user. */

export const GetMeQuery = async (): Promise<MutationResult<AuthUser>> => {
  return unwrap<AuthUser>(api.get("/auth/me", { headers: authHeaders() }));
};

/* ────────────────────────── Change password ────────────────────── */

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required."),
    newPassword: passwordField,
    confirmNewPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmNewPassword, {
    message: "Passwords don't match.",
    path: ["confirmNewPassword"],
  });

export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export const ChangePasswordMutation = async (
  values: ChangePasswordValues,
): Promise<MutationResult<{ message: string }>> => {
  const parsed = changePasswordSchema.safeParse(values);
  if (!parsed.success) {
    return { success: false, errors: parsed.error.flatten().fieldErrors };
  }

  const { currentPassword, newPassword } = parsed.data;
  return unwrap<{ message: string }>(
    api.post(
      "/auth/change-password",
      { currentPassword, newPassword },
      { headers: authHeaders() },
    ),
  );
};

/* ─────────────────────── Update account ────────────────────────── */

export const UpdateAccountMutation = async (
  values: Partial<{
    firstName: string;
    lastName: string;
    email: string;
    hadOnboarded: boolean;
  }>,
): Promise<MutationResult<AuthUser>> => {
  return unwrap<AuthUser>(
    api.put("/auth/update-account", values, { headers: authHeaders() }),
  );
};


export interface AccountDeletionRequest {
  id: string;
  userId: string;
  status: "PENDING" | "CANCELLED" | "COMPLETED";
  requestedAt: string;
  scheduledFor: string;
  cancelledAt: string | null;
  completedAt: string | null;
}

export const requestAccountDeletion = async (input: {
  confirmation: string;
}): Promise<MutationResult<AccountDeletionRequest>> => {
  return unwrap<AccountDeletionRequest>(
    api.post("/auth/account-deletion", input, {
      headers: authHeaders(),
    }),
  );
};

export const cancelAccountDeletion = async (): Promise<
  MutationResult<AccountDeletionRequest>
> => {
  return unwrap<AccountDeletionRequest>(
    api.delete("/auth/account-deletion", {
      headers: authHeaders(),
    }),
  );
};