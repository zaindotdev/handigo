import { prisma, Prisma } from "@handigo/db";
import { appLogger as logger } from "logger";
import {
  loginSchema,
  registerSchema,
  requestPasswordResetSchema,
  confirmPasswordResetSchema,
  verifyEmailSchema,
  changePasswordSchema,
  updateAccountSchema,
  socialAuthStartSchema,
  socialAuthExchangeSchema,
  appleNativeAuthStartSchema,
  appleNativeAuthSchema,
} from "validations";
import type { User } from "@handigo/db";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import ms from "ms";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { generateToken, hashToken } from "../utils/token";
import { invalidateCachedUser } from "./cache/user-cache.service";
import { toSafeUser, type SafeUser } from "../utils/";
import { enqueueEmail } from "@handigo/jobs/client";
import {
  isNotFoundError,
  isUniqueConstraintError,
} from "../utils/errors/prisma";

interface TokenPayload {
  userId: string;
  email: string;
  role: User["role"];
}

interface Tokens {
  accessToken: string;
  refreshToken: string;
}

const EMAIL_VERIFY_PREFIX = "email-verify";
const PASSWORD_RESET_PREFIX = "password-reset";
const SOCIAL_LOGIN_PREFIX = "social-login";

export function isExpectedAuthFailure(error: unknown): boolean {
  return (
    error instanceof Error &&
    [
      "Invalid email or password",
      "Invalid or expired verification token",
      "Invalid or expired reset token",
      "Refresh token is invalid or has expired",
      "Email is already verified",
    ].includes(error.message)
  );
}
const APPLE_NATIVE_NONCE_PREFIX = "apple-native";
const EMAIL_VERIFY_TTL_MS = ms("24h");
const PASSWORD_RESET_TTL_MS = ms("30m");
const SOCIAL_LOGIN_TTL_MS = ms("2m");
const APPLE_NATIVE_NONCE_TTL_MS = ms("10m");
const CURRENT_TERMS_VERSION = "2026-09-20";
const APPLE_JWKS = createRemoteJWKSet(
  new URL("https://appleid.apple.com/auth/keys"),
);

export type SocialProvider = "APPLE" | "GOOGLE" | "FACEBOOK";

export interface SocialProfile {
  providerAccountId: string;
  email: string;
  firstName: string;
  lastName: string;
}

interface SocialState extends jwt.JwtPayload {
  provider: SocialProvider;
  role: "CUSTOMER" | "TECHNICIAN";
  intent: "login" | "register";
  redirect: string;
  client: "web" | "mobile";
  acceptTerms: boolean;
  ageConfirmed: boolean;
}

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

export class AuthService {
  private static get accessTokenSecret(): string {
    return requireEnv("ACCESS_TOKEN_SECRET");
  }

  private static get accessTokenExpiry(): string {
    return requireEnv("ACCESS_TOKEN_EXPIRY");
  }

  private static get refreshTokenSecret(): string {
    return requireEnv("REFRESH_TOKEN_SECRET");
  }

  private static get refreshTokenExpiry(): string {
    return requireEnv("REFRESH_TOKEN_EXPIRY");
  }

  private static get frontendUrl(): string {
    return requireEnv("FRONTEND_URL");
  }

  private static async generateTokens(user: SafeUser): Promise<Tokens> {
    const tokenPayload: TokenPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = jwt.sign(tokenPayload, this.accessTokenSecret, {
      expiresIn: this.accessTokenExpiry as jwt.SignOptions["expiresIn"],
    });

    const refreshToken = jwt.sign(tokenPayload, this.refreshTokenSecret, {
      expiresIn: this.refreshTokenExpiry as jwt.SignOptions["expiresIn"],
    });

    const expiresAt = new Date(
      Date.now() + ms(this.refreshTokenExpiry as ms.StringValue),
    );

    await prisma.refreshToken.create({
      data: { userId: user.id, tokenHash: hashToken(refreshToken), expiresAt },
    });

    return { accessToken, refreshToken };
  }

  public static createSocialState(
    providerValue: string,
    input: unknown,
  ): string {
    const provider = providerValue.toUpperCase() as SocialProvider;
    if (!["APPLE", "GOOGLE", "FACEBOOK"].includes(provider)) {
      throw new Error("Unsupported social login provider");
    }

    const { role, intent, redirect, client, acceptTerms, ageConfirmed } =
      socialAuthStartSchema.parse(input);
    return jwt.sign(
      {
        provider,
        role,
        intent,
        redirect,
        client,
        acceptTerms,
        ageConfirmed,
      },
      requireEnv("SESSION_SECRET"),
      { expiresIn: "10m" },
    );
  }

  private static verifySocialState(
    providerValue: string,
    state: string,
    stateCookie: string | undefined,
  ): SocialState {
    if (!stateCookie || stateCookie !== state) {
      throw new Error("Invalid social login state");
    }

    const decoded = jwt.verify(
      state,
      requireEnv("SESSION_SECRET"),
    ) as SocialState;
    const provider = providerValue.toUpperCase();
    if (
      !["APPLE", "GOOGLE", "FACEBOOK"].includes(provider) ||
      decoded.provider !== provider ||
      (decoded.role !== "CUSTOMER" && decoded.role !== "TECHNICIAN") ||
      (decoded.intent !== "login" && decoded.intent !== "register") ||
      (decoded.client !== "web" && decoded.client !== "mobile") ||
      typeof decoded.acceptTerms !== "boolean" ||
      typeof decoded.ageConfirmed !== "boolean" ||
      (decoded.redirect &&
        (!decoded.redirect.startsWith("/") ||
          decoded.redirect.startsWith("//")))
    ) {
      throw new Error("Invalid social login state");
    }
    return decoded;
  }

  public static socialClientForState(
    provider: string,
    state: string,
    stateCookie: string | undefined,
  ) {
    return this.verifySocialState(provider, state, stateCookie).client;
  }

  /**
   * Resolves the user for a social profile, creating one when none exists.
   * OAuth is independent of prior registration: if there is no linked social
   * account and no user with the provider's email, a new verified user is
   * created from the OAuth profile regardless of the original intent.
   */
  private static async findOrCreateSocialUser(
    provider: SocialProvider,
    profile: SocialProfile,
    role: "CUSTOMER" | "TECHNICIAN",
    consent?: { acceptTerms: boolean; ageConfirmed: boolean },
  ): Promise<SafeUser> {
    const findAccount = () =>
      prisma.socialAccount.findUnique({
        where: {
          provider_providerAccountId: {
            provider,
            providerAccountId: profile.providerAccountId,
          },
        },
        include: { user: true },
      });

    const linked = await findAccount();
    if (linked) return toSafeUser(linked.user);
    if (!profile.email) {
      throw new Error("Apple account must provide a verified email");
    }

    const email = profile.email.toLowerCase();
    const hasConsent = Boolean(consent?.acceptTerms && consent?.ageConfirmed);

    try {
      return await prisma.$transaction(async (tx) => {
        const existingUser = await tx.user.findUnique({ where: { email } });

        if (existingUser) {
          if (existingUser.status !== "ACTIVE") {
            throw new Error("Account is not active");
          }

          const existingProviderAccount = await tx.socialAccount.findUnique({
            where: {
              userId_provider: { userId: existingUser.id, provider },
            },
          });
          if (
            existingProviderAccount &&
            existingProviderAccount.providerAccountId !==
              profile.providerAccountId
          ) {
            throw new Error(
              `This Handigo account is already linked to another ${provider.toLowerCase()} account.`,
            );
          }
          if (!existingProviderAccount) {
            await tx.socialAccount.create({
              data: {
                userId: existingUser.id,
                provider,
                providerAccountId: profile.providerAccountId,
              },
            });
          }

          const acceptedAt = new Date();
          const updated = await tx.user.update({
            where: { id: existingUser.id },
            data: {
              emailVerified: true,
              ...(hasConsent && {
                termsAcceptedAt: existingUser.termsAcceptedAt ?? acceptedAt,
                ageConfirmedAt: existingUser.ageConfirmedAt ?? acceptedAt,
                termsVersion: CURRENT_TERMS_VERSION,
              }),
            },
          });
          return toSafeUser(updated);
        }

        // No user yet: create one from the OAuth profile, regardless of intent.
        const acceptedAt = new Date();
        const user = await tx.user.create({
          data: {
            email,
            firstName: profile.firstName,
            lastName: profile.lastName,
            role,
            authProvider: provider,
            emailVerified: true,
            ...(hasConsent && {
              termsAcceptedAt: acceptedAt,
              ageConfirmedAt: acceptedAt,
              termsVersion: CURRENT_TERMS_VERSION,
            }),
            socialAccounts: {
              create: {
                provider,
                providerAccountId: profile.providerAccountId,
              },
            },
          },
        });
        return toSafeUser(user);
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        // A concurrent callback created the account first.
        const account = await findAccount();
        if (account) return toSafeUser(account.user);
      }
      throw error;
    }
  }

  public static async completeSocialAuthorization(
    providerValue: string,
    profile: SocialProfile,
    state: string,
    stateCookie: string | undefined,
  ): Promise<{
    loginCode: string;
    redirect: string;
    client: "web" | "mobile";
  }> {
    const socialState = this.verifySocialState(
      providerValue,
      state,
      stateCookie,
    );
    const user = await this.findOrCreateSocialUser(
      socialState.provider,
      profile,
      socialState.role,
      {
        acceptTerms: socialState.acceptTerms,
        ageConfirmed: socialState.ageConfirmed,
      },
    );
    if (user.status !== "ACTIVE") throw new Error("Account is not active");

    const { rawToken, hashedToken } = generateToken();
    const identifier = `${SOCIAL_LOGIN_PREFIX}:${user.id}`;
    await prisma.$transaction([
      prisma.verificationToken.deleteMany({ where: { identifier } }),
      prisma.verificationToken.create({
        data: {
          identifier,
          token: hashedToken,
          expires: new Date(Date.now() + SOCIAL_LOGIN_TTL_MS),
        },
      }),
    ]);
    return {
      loginCode: rawToken,
      redirect: socialState.redirect,
      client: socialState.client,
    };
  }

  public static async exchangeSocialLogin(
    input: unknown,
  ): Promise<{ user: SafeUser; tokens: Tokens }> {
    const { code } = socialAuthExchangeSchema.parse(input);
    const hashedCode = hashToken(code);
    const user = await prisma.$transaction(async (tx) => {
      const record = await tx.verificationToken.findUnique({
        where: { token: hashedCode },
      });
      if (
        !record ||
        !record.identifier.startsWith(`${SOCIAL_LOGIN_PREFIX}:`) ||
        record.expires < new Date()
      ) {
        throw new Error("Invalid or expired social login code");
      }
      await tx.verificationToken.delete({ where: { token: hashedCode } });
      const userId = record.identifier.slice(`${SOCIAL_LOGIN_PREFIX}:`.length);
      const found = await tx.user.findUnique({ where: { id: userId } });
      if (!found || found.status !== "ACTIVE") {
        throw new Error("Account is not active");
      }
      return found;
    });
    const safeUser = toSafeUser(user);
    return { user: safeUser, tokens: await this.generateTokens(safeUser) };
  }

  public static async createAppleNativeNonce(input: unknown) {
    const { role, intent, acceptTerms, ageConfirmed } =
      appleNativeAuthStartSchema.parse(input);
    const { rawToken, hashedToken } = generateToken();
    await prisma.verificationToken.create({
      data: {
        identifier: `${APPLE_NATIVE_NONCE_PREFIX}:${role}:${intent}:${acceptTerms}:${ageConfirmed}`,
        token: hashedToken,
        expires: new Date(Date.now() + APPLE_NATIVE_NONCE_TTL_MS),
      },
    });
    return { nonce: rawToken };
  }

  public static async authenticateNativeApple(input: unknown) {
    const data = appleNativeAuthSchema.parse(input);
    let payload;
    try {
      ({ payload } = await jwtVerify(data.identityToken, APPLE_JWKS, {
        issuer: "https://appleid.apple.com",
        audience: requireEnv("APPLE_IOS_CLIENT_ID"),
      }));
    } catch {
      throw new Error("Invalid Apple identity token");
    }
    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      ![true, "true"].includes(payload.email_verified as boolean | string) ||
      payload.nonce !== data.nonce
    ) {
      throw new Error("Invalid Apple identity token");
    }

    const hashedNonce = hashToken(data.nonce);
    await prisma.$transaction(async (tx) => {
      const nonce = await tx.verificationToken.findUnique({
        where: { token: hashedNonce },
      });
      if (
        !nonce ||
        nonce.identifier !==
          `${APPLE_NATIVE_NONCE_PREFIX}:${data.role}:${data.intent}:${data.acceptTerms}:${data.ageConfirmed}` ||
        nonce.expires < new Date()
      ) {
        throw new Error("Invalid or expired Apple authentication nonce");
      }
      await tx.verificationToken.delete({ where: { token: hashedNonce } });
    });

    const user = await this.findOrCreateSocialUser(
      "APPLE",
      {
        providerAccountId: payload.sub,
        email: payload.email.toLowerCase(),
        firstName: data.firstName || "Handigo",
        lastName: data.lastName || "User",
      },
      data.role,
      { acceptTerms: data.acceptTerms, ageConfirmed: data.ageConfirmed },
    );
    if (user.status !== "ACTIVE") throw new Error("Account is not active");
    return { user, tokens: await this.generateTokens(user) };
  }

  // --- email verification ---------------------------------------------

  private static async issueEmailVerificationToken(
    userId: string,
    email: string,
  ): Promise<void> {
    const identifier = `${EMAIL_VERIFY_PREFIX}:${userId}`;
    const { rawToken, hashedToken } = generateToken();
    const expires = new Date(Date.now() + EMAIL_VERIFY_TTL_MS);

    // remove any stale outstanding tokens for this user first, so only the
    // most recently issued link is ever valid
    await prisma.verificationToken.deleteMany({ where: { identifier } });

    await prisma.verificationToken.create({
      data: { identifier, token: hashedToken, expires },
    });

    const verificationLink = `${this.frontendUrl}/verify-email?token=${rawToken}`;

    try {
      await enqueueEmail({
        type: "email-verification",
        to: email,
        verificationLink,
      });
    } catch (error) {
      // don't fail registration just because the email provider hiccuped,
      // log it and let the user request a resend later
      logger.error("Failed to send verification email during registration", {
        userId,
        error,
      });
    }
  }

  public static async verifyEmail(
    data: Parameters<typeof verifyEmailSchema.parse>[0],
  ): Promise<void> {
    try {
      const { token } = verifyEmailSchema.parse(data);
      const hashedToken = hashToken(token);

      const record = await prisma.verificationToken.findUnique({
        where: { token: hashedToken },
      });

      if (!record || !record.identifier.startsWith(`${EMAIL_VERIFY_PREFIX}:`)) {
        throw new Error("Invalid or expired verification token");
      }

      if (record.expires < new Date()) {
        await prisma.verificationToken.delete({
          where: { token: hashedToken },
        });
        throw new Error("Invalid or expired verification token");
      }

      const userId = record.identifier.slice(`${EMAIL_VERIFY_PREFIX}:`.length);

      await prisma.user.update({
        where: { id: userId },
        data: { emailVerified: true },
      });

      await prisma.verificationToken.delete({ where: { token: hashedToken } });
      await invalidateCachedUser(userId);
    } catch (error) {
      if (isNotFoundError(error)) {
        throw new Error("Invalid or expired verification token");
      }
      if (!isExpectedAuthFailure(error))
        logger.error("Error verifying email", { error });
      throw error;
    }
  }

  public static async resendVerificationEmail(userId: string): Promise<void> {
    try {
      const user = await prisma.user.findUnique({ where: { id: userId } });

      if (!user) {
        throw new Error("User not found");
      }

      if (user.emailVerified) {
        throw new Error("Email is already verified");
      }

      await this.issueEmailVerificationToken(user.id, user.email);
    } catch (error) {
      if (!isExpectedAuthFailure(error))
        logger.error("Error resending verification email", { userId, error });
      throw error;
    }
  }

  // --- password reset ----------------------------------------------------

  public static async requestPasswordReset(
    data: Parameters<typeof requestPasswordResetSchema.parse>[0],
  ): Promise<void> {
    try {
      const { email } = requestPasswordResetSchema.parse(data);

      const user = await prisma.user.findUnique({ where: { email } });

      // don't reveal whether the email exists: respond the same way either way
      if (!user) {
        logger.info("Password reset requested for non-existent email", {
          email,
        });
        return;
      }

      const identifier = `${PASSWORD_RESET_PREFIX}:${user.id}`;
      const { rawToken, hashedToken } = generateToken();
      const expires = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

      await prisma.verificationToken.deleteMany({ where: { identifier } });
      await prisma.verificationToken.create({
        data: { identifier, token: hashedToken, expires },
      });

      const resetLink = `${this.frontendUrl}/reset-password?token=${rawToken}`;

      await enqueueEmail({
        type: "password-reset",
        to: user.email,
        resetLink,
      });
    } catch (error) {
      logger.error("Error requesting password reset", { error });
      throw error;
    }
  }

  public static async confirmPasswordReset(
    data: Parameters<typeof confirmPasswordResetSchema.parse>[0],
  ): Promise<void> {
    try {
      const { token, newPassword } = confirmPasswordResetSchema.parse(data);
      const hashedToken = hashToken(token);

      const record = await prisma.verificationToken.findUnique({
        where: { token: hashedToken },
      });

      if (
        !record ||
        !record.identifier.startsWith(`${PASSWORD_RESET_PREFIX}:`)
      ) {
        throw new Error("Invalid or expired reset token");
      }

      if (record.expires < new Date()) {
        await prisma.verificationToken.delete({
          where: { token: hashedToken },
        });
        throw new Error("Invalid or expired reset token");
      }

      const userId = record.identifier.slice(
        `${PASSWORD_RESET_PREFIX}:`.length,
      );
      const passwordHash = await bcrypt.hash(newPassword, 10);

      const user = await prisma.user.update({
        where: { id: userId },
        data: { passwordHash },
      });

      await prisma.verificationToken.delete({ where: { token: hashedToken } });
      await invalidateCachedUser(userId);

      // best-effort notice: a failed email here shouldn't fail the reset itself
      try {
        await enqueueEmail({ type: "password-changed", to: user.email });
      } catch (error) {
        logger.error("Failed to send password changed notice", {
          userId,
          error,
        });
      }
    } catch (error) {
      if (isNotFoundError(error)) {
        throw new Error("Invalid or expired reset token");
      }
      if (!isExpectedAuthFailure(error))
        logger.error("Error confirming password reset", { error });
      throw error;
    }
  }

  // --- existing methods, unchanged ---------------------------------------

  public static async getMe(userId: string): Promise<SafeUser> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          status: true,
          authProvider: true,
          createdAt: true,
          updatedAt: true,
          hadOnboarded: true,
          avatarUrl: true,
        },
      });
      if (!user) throw new Error("User not found");
      return user;
    } catch (error) {
      logger.error("Error fetching user data", { error });
      throw error;
    }
  }

  public static async register(
    data: Parameters<typeof registerSchema.parse>[0],
  ): Promise<{ user: SafeUser; tokens: Tokens }> {
    try {
      const validatedData = registerSchema.parse(data);

      const existingUser = await prisma.user.findUnique({
        where: { email: validatedData.email },
      });
      if (existingUser) throw new Error("User already exists");

      const passwordHash = await bcrypt.hash(validatedData.password, 10);

      const user = await prisma.user.create({
        data: {
          email: validatedData.email,
          passwordHash,
          firstName: validatedData.firstName,
          lastName: validatedData.lastName,
          authProvider: validatedData.authProvider,
          role: validatedData.role,
          termsAcceptedAt: new Date(),
          ageConfirmedAt: new Date(),
          termsVersion: CURRENT_TERMS_VERSION,
        },
      });

      const safeUser = toSafeUser(user);
      const tokens = await this.generateTokens(safeUser);

      await this.issueEmailVerificationToken(user.id, user.email);

      return { user: safeUser, tokens };
    } catch (error) {
      logger.error("Error registering user", { error });
      throw error;
    }
  }

  public static async login(
    data: Parameters<typeof loginSchema.parse>[0],
  ): Promise<{ user: SafeUser; tokens: Tokens }> {
    try {
      const validatedData = loginSchema.parse(data);
      const user = await prisma.user.findUnique({
        where: { email: validatedData.email },
      });

      if (!user) throw new Error("Invalid email or password");
      if (!user.passwordHash) {
        throw new Error(
          "User does not have a password set. Please use the appropriate login method.",
        );
      }

      const isPasswordValid = await bcrypt.compare(
        validatedData.password,
        user.passwordHash,
      );
      if (!isPasswordValid) throw new Error("Invalid email or password");

      const safeUser = toSafeUser(user);
      const tokens = await this.generateTokens(safeUser);

      return { user: safeUser, tokens };
    } catch (error) {
      if (!isExpectedAuthFailure(error))
        logger.error("Error logging in user", { error });
      throw error;
    }
  }

  public static async refreshTokens(refreshToken: string): Promise<Tokens> {
    try {
      const decoded = jwt.verify(
        refreshToken,
        this.refreshTokenSecret,
      ) as TokenPayload;

      const storedToken = await prisma.refreshToken.findUnique({
        where: { tokenHash: hashToken(refreshToken) },
      });
      if (!storedToken || storedToken.expiresAt < new Date()) {
        throw new Error("Refresh token is invalid or has expired");
      }

      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
      });
      if (!user) throw new Error("User not found");

      await prisma.refreshToken.delete({ where: { id: storedToken.id } });

      return this.generateTokens(toSafeUser(user));
    } catch (error) {
      logger.error("Error refreshing tokens", { error });
      throw error;
    }
  }

  public static async logout(refreshToken: string): Promise<void> {
    try {
      await prisma.refreshToken.deleteMany({
        where: { tokenHash: hashToken(refreshToken) },
      });
    } catch (error) {
      logger.error("Error logging out user", { error });
      throw error;
    }
  }

  public static async changePassword(
    userId: string,
    data: Parameters<typeof changePasswordSchema.parse>[0],
  ): Promise<void> {
    try {
      const { currentPassword, newPassword } = changePasswordSchema.parse(data);
      const user = await prisma.user.findUnique({ where: { id: userId } });

      if (!user) throw new Error("User not found");
      if (!user.passwordHash) {
        throw new Error(
          "User does not have a password set. Please use the appropriate login method.",
        );
      }

      const isCurrentPasswordValid = await bcrypt.compare(
        currentPassword,
        user.passwordHash,
      );
      if (!isCurrentPasswordValid)
        throw new Error("Current password is incorrect");

      const newPasswordHash = await bcrypt.hash(newPassword, 10);
      await prisma.user.update({
        where: { id: userId },
        data: { passwordHash: newPasswordHash },
      });
      await invalidateCachedUser(userId);
    } catch (error) {
      logger.error("Error changing password", { error });
      throw error;
    }
  }

  public static async updateAccount(
    userId: string,
    data: Parameters<typeof updateAccountSchema.parse>[0],
  ): Promise<SafeUser> {
    try {
      const validatedData = updateAccountSchema.parse(data);
      const currentUser = await prisma.user.findUnique({
        where: { id: userId },
      });
      if (!currentUser) throw new Error("User not found");
      const emailChanged =
        validatedData.email !== undefined &&
        validatedData.email !== currentUser.email;
      const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: {
          ...validatedData,
          ...(emailChanged && { emailVerified: false }),
        },
      });
      await invalidateCachedUser(userId);
      if (emailChanged) {
        await this.issueEmailVerificationToken(userId, updatedUser.email);
      }
      return toSafeUser(updatedUser);
    } catch (error) {
      if (isNotFoundError(error)) throw new Error("User not found");
      if (isUniqueConstraintError(error))
        throw new Error("Email is already in use");
      logger.error("Error updating account", { error });
      throw error;
    }
  }

  public static async updateAvatar(
    userId: string,
    avatarUrl: string,
  ): Promise<SafeUser> {
    try {
      const user = await prisma.user.update({
        where: { id: userId },
        data: { avatarUrl },
      });
      await invalidateCachedUser(userId);
      return toSafeUser(user);
    } catch (error) {
      if (isNotFoundError(error)) throw new Error("User not found");
      logger.error("Error updating avatar", { userId, error });
      throw error;
    }
  }

  public static async deleteAccount(userId: string): Promise<void> {
    return this.deleteUser(userId);
  }

  public static async getAllUsers(): Promise<SafeUser[]> {
    try {
      return await prisma.user.findMany({
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          status: true,
          authProvider: true,
          createdAt: true,
          updatedAt: true,
          hadOnboarded: true,
          avatarUrl: true,
        },
      });
    } catch (error) {
      logger.error("Error fetching all users", { error });
      throw error;
    }
  }

  public static async suspendUser(userId: string): Promise<void> {
    try {
      await prisma.user.update({
        where: { id: userId },
        data: { status: "SUSPENDED" },
      });
      await invalidateCachedUser(userId);
    } catch (error) {
      if (isNotFoundError(error)) throw new Error("User not found");
      logger.error("Error suspending user", { error });
      throw error;
    }
  }

  public static async activateUser(userId: string): Promise<void> {
    try {
      await prisma.user.update({
        where: { id: userId },
        data: { status: "ACTIVE" },
      });
      await invalidateCachedUser(userId);
    } catch (error) {
      if (isNotFoundError(error)) throw new Error("User not found");
      logger.error("Error activating user", { error });
      throw error;
    }
  }

  public static async deleteUser(userId: string): Promise<void> {
    try {
      await prisma.user.delete({ where: { id: userId } });
      await invalidateCachedUser(userId);
    } catch (error) {
      if (isNotFoundError(error)) throw new Error("User not found");
      logger.error("Error deleting user", { error });
      throw error;
    }
  }
}