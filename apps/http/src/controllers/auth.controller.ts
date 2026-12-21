import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AuthService, isExpectedAuthFailure } from "../services/auth.service";
import { appLogger as logger } from "logger";
import { ApiResponse } from "../utils/response";
import { isSocialProviderConfigured, passport } from "../libs/passport";
import type { SocialProfile } from "../services/auth.service";
import { uploadOnCloudinary } from "../utils/cloudinary";

const REFRESH_TOKEN_COOKIE = "refreshToken";
const OAUTH_STATE_COOKIE = "oauthState";

const useSecureCookies =
  process.env.FRONTEND_URL?.startsWith("https://") ?? false;

const refreshCookieOptions = {
  httpOnly: true,
  secure: useSecureCookies,
  sameSite: "strict" as const,
  path: "/",
};

const oauthStateCookieOptions = {
  httpOnly: true,
  secure: useSecureCookies,
  sameSite: (useSecureCookies ? "none" : "lax") as "none" | "lax",
  path: `${process.env.API_PREFIX || "/api/v1"}/auth/oauth`,
  maxAge: 10 * 60 * 1000,
};

function frontendAuthUrl(path: string): URL {
  return new URL(path, process.env.FRONTEND_URL);
}

function resolveErrorStatus(error: unknown): {
  status: number;
  message: string;
} {
  if (error instanceof ZodError) {
    return {
      status: 400,
      message: error.issues.map((i) => i.message).join(", "),
    };
  }

  if (error instanceof Error) {
    if (error.message.includes("already linked to another")) {
      return { status: 409, message: error.message };
    }

    switch (error.message) {
      case "User already exists":
        return { status: 409, message: error.message };
      case "Invalid email or password":
      case "Current password is incorrect":
        return { status: 401, message: error.message };
      case "User not found":
        return { status: 404, message: error.message };
      case "Email is already in use":
      case "Email is already verified":
        return { status: 409, message: error.message };
      case "Refresh token is invalid or has expired":
      case "Invalid or expired verification token":
      case "Invalid or expired reset token":
      case "Invalid or expired social login code":
      case "Unsupported social login provider":
      case "Invalid social login state":
      case "Invalid Apple identity token":
      case "Invalid or expired Apple authentication nonce":
      case "Apple account must provide a verified email":
        return { status: 400, message: error.message };
      case "Unsupported or unconfigured social login provider":
        return { status: 503, message: error.message };
      case "Account is not active":
        return { status: 403, message: error.message };
      case "No Handigo account is linked to this social profile. Create an account first.":
        return { status: 404, message: error.message };
      case "User does not have a password set. Please use the appropriate login method.":
        return { status: 400, message: error.message };
      default:
        return { status: 500, message: "Internal Server Error" };
    }
  }

  return { status: 500, message: "Internal Server Error" };
}

export class AuthController {
  public static startSocialLogin(
    req: Request,
    res: Response,
    next: NextFunction,
  ) {
    try {
      const provider = req.params.provider as string;
      if (!isSocialProviderConfigured(provider)) {
        throw new Error("Unsupported or unconfigured social login provider");
      }
      const state = AuthService.createSocialState(provider, req.query);
      res.cookie(OAUTH_STATE_COOKIE, state, oauthStateCookieOptions);
      return passport.authenticate(provider, {
        session: false,
        state,
        scope:
          provider === "google"
            ? ["openid", "email", "profile"]
            : provider === "facebook"
              ? ["email", "public_profile"]
              : ["name", "email"],
        ...(provider === "google" && { prompt: "select_account" }),
      })(req, res, next);
    } catch (error) {
      logger.error("Error starting social login", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status, "Social Login Failed");
    }
  }

  public static socialLoginCallback(
    req: Request,
    res: Response,
    next: NextFunction,
  ) {
    const fail = (error: unknown, code = "failed") => {
      logger.error("Error completing social login", { error });
      res.clearCookie(OAUTH_STATE_COOKIE, {
        path: oauthStateCookieOptions.path,
      });
      const provider = req.params.provider as string;
      const returnedState = req.query.state ?? req.body?.state;
      let errorUrl = frontendAuthUrl("/login");
      try {
        if (
          typeof returnedState === "string" &&
          AuthService.socialClientForState(
            provider,
            returnedState,
            req.cookies?.[OAUTH_STATE_COOKIE],
          ) === "mobile"
        ) {
          errorUrl = new URL(
            `${process.env.MOBILE_APP_SCHEME || "handigo"}://oauth/callback`,
          );
        }
      } catch {
        // Invalid state is intentionally returned to the web login page.
      }
      const message = error instanceof Error ? error.message : "";
      errorUrl.searchParams.set(
        "oauthError",
        code === "cancelled"
          ? code
          : message.includes("already linked to another")
            ? "account_exists"
            : message.startsWith("No Handigo account")
              ? "no_account"
              : message.includes("email")
                ? "email_required"
                : "failed",
      );
      return res.redirect(errorUrl.toString());
    };

    const provider = req.params.provider as string;
    const responseError = req.query.error ?? req.body?.error;
    const responseState = req.query.state ?? req.body?.state;
    if (typeof responseError === "string") {
      return fail(new Error(responseError), "cancelled");
    }
    if (
      !isSocialProviderConfigured(provider) ||
      typeof responseState !== "string"
    ) {
      return fail(new Error("Invalid social login response"));
    }

    return passport.authenticate(
      provider,
      { session: false },
      (passportError: unknown, profile: SocialProfile | false | null) => {
        if (passportError || !profile) {
          fail(passportError ?? new Error("Social login failed"));
          return;
        }
        void AuthService.completeSocialAuthorization(
          provider,
          profile,
          responseState,
          req.cookies?.[OAUTH_STATE_COOKIE],
        )
          .then((result) => {
            res.clearCookie(OAUTH_STATE_COOKIE, {
              path: oauthStateCookieOptions.path,
            });
            const callbackUrl =
              result.client === "mobile"
                ? new URL(
                    `${process.env.MOBILE_APP_SCHEME || "handigo"}://oauth/callback`,
                  )
                : frontendAuthUrl("/oauth/callback");
            callbackUrl.searchParams.set("code", result.loginCode);
            if (result.redirect) {
              callbackUrl.searchParams.set("redirect", result.redirect);
            }
            res.redirect(callbackUrl.toString());
          })
          .catch(fail);
      },
    )(req, res, next);
  }

  public static async exchangeSocialLogin(req: Request, res: Response) {
    try {
      const { tokens, user } = await AuthService.exchangeSocialLogin(req.body);
      res.cookie(
        REFRESH_TOKEN_COOKIE,
        tokens.refreshToken,
        refreshCookieOptions,
      );
      return ApiResponse.success(
        res,
        {
          user,
          accessToken: tokens.accessToken,
          ...(req.get("x-client-platform") === "mobile" && {
            refreshToken: tokens.refreshToken,
          }),
        },
        200,
      );
    } catch (error) {
      logger.error("Error exchanging social login code", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status, "Social Login Failed");
    }
  }

  public static async createAppleNativeNonce(req: Request, res: Response) {
    try {
      const result = await AuthService.createAppleNativeNonce(req.body);
      return ApiResponse.success(res, result);
    } catch (error) {
      logger.error("Error creating Apple authentication nonce", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status, "Apple Login Failed");
    }
  }

  public static async nativeAppleLogin(req: Request, res: Response) {
    try {
      const { tokens, user } = await AuthService.authenticateNativeApple(
        req.body,
      );
      res.cookie(
        REFRESH_TOKEN_COOKIE,
        tokens.refreshToken,
        refreshCookieOptions,
      );
      return ApiResponse.success(res, {
        user,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      });
    } catch (error) {
      logger.error("Error completing native Apple login", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status, "Apple Login Failed");
    }
  }

  public static async register(req: Request, res: Response) {
    try {
      const { tokens, user } = await AuthService.register(req.body);
      res.cookie(
        REFRESH_TOKEN_COOKIE,
        tokens.refreshToken,
        refreshCookieOptions,
      );
      return ApiResponse.success(
        res,
        {
          user,
          accessToken: tokens.accessToken,
          ...(req.get("x-client-platform") === "mobile" && {
            refreshToken: tokens.refreshToken,
          }),
        },
        201,
      );
    } catch (error) {
      logger.error("Error in register controller:", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(
        res,
        message,
        status,
        "Registration Failed",
        error,
      );
    }
  }

  public static async login(req: Request, res: Response) {
    try {
      const { tokens, user } = await AuthService.login(req.body);
      res.cookie(
        REFRESH_TOKEN_COOKIE,
        tokens.refreshToken,
        refreshCookieOptions,
      );
      return ApiResponse.success(
        res,
        {
          user,
          accessToken: tokens.accessToken,
          ...(req.get("x-client-platform") === "mobile" && {
            refreshToken: tokens.refreshToken,
          }),
        },
        200,
      );
    } catch (error) {
      if (isExpectedAuthFailure(error)) logger.warn("Login request rejected", { error });
      else logger.error("Error in login controller:", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status, "Login Failed", error);
    }
  }

  public static async refreshTokens(req: Request, res: Response) {
    try {
      const mobileRefreshToken =
        req.get("x-client-platform") === "mobile"
          ? req.body?.refreshToken
          : undefined;
      const refreshToken =
        mobileRefreshToken ?? req.cookies?.[REFRESH_TOKEN_COOKIE];
      if (!refreshToken) {
        return ApiResponse.error(
          res,
          "Refresh token missing",
          401,
          "Unauthorized",
        );
      }

      const tokens = await AuthService.refreshTokens(refreshToken);
      res.cookie(
        REFRESH_TOKEN_COOKIE,
        tokens.refreshToken,
        refreshCookieOptions,
      );
      return ApiResponse.success(
        res,
        {
          accessToken: tokens.accessToken,
          ...(mobileRefreshToken && { refreshToken: tokens.refreshToken }),
        },
        200,
      );
    } catch (error) {
      logger.error("Error in refreshTokens controller:", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(
        res,
        message,
        status,
        "Token Refresh Failed",
        error,
      );
    }
  }

  public static async changePassword(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return ApiResponse.error(
          res,
          "User not authenticated",
          401,
          "Unauthorized",
        );
      }
      await AuthService.changePassword(userId, req.body);
      return ApiResponse.success(
        res,
        { message: "Password changed successfully" },
        200,
      );
    } catch (error) {
      logger.error("Error in changePassword controller:", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(
        res,
        message,
        status,
        "Password Change Failed",
        error,
      );
    }
  }

  public static async updateAccount(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return ApiResponse.error(
          res,
          "User not authenticated",
          401,
          "Unauthorized",
        );
      }
      const result = await AuthService.updateAccount(userId, req.body);
      return ApiResponse.success(res, result, 200);
    } catch (error) {
      logger.error("Error in updateAccount controller:", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(
        res,
        message,
        status,
        "Account Update Failed",
        error,
      );
    }
  }

  public static async updateAvatar(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return ApiResponse.error(
          res,
          "User not authenticated",
          401,
          "Unauthorized",
        );
      }
      const file = req.file;
      if (!file) {
        return ApiResponse.error(
          res,
          "Choose an avatar image",
          400,
          "Bad Request",
        );
      }
      if (!file.mimetype.startsWith("image/")) {
        await Bun.file(file.path)
          .delete()
          .catch(() => undefined);
        return ApiResponse.error(
          res,
          "Avatar must be an image",
          400,
          "Bad Request",
        );
      }
      const uploaded = await uploadOnCloudinary(file.path, "handigo/avatars");
      if (!uploaded) {
        return ApiResponse.error(
          res,
          "Avatar upload failed",
          500,
          "Upload Failed",
        );
      }
      const user = await AuthService.updateAvatar(userId, uploaded.secure_url);
      return ApiResponse.success(res, user);
    } catch (error) {
      logger.error("Error updating avatar", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status, "Avatar Update Failed");
    }
  }

  public static async getMe(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return ApiResponse.error(
          res,
          "User not authenticated",
          401,
          "Unauthorized",
        );
      }
      const result = await AuthService.getMe(userId);
      return ApiResponse.success(res, result, 200);
    } catch (error) {
      logger.error("Error in getMe controller:", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(
        res,
        message,
        status,
        "Fetch User Failed",
        error,
      );
    }
  }

  public static async logout(req: Request, res: Response) {
    try {
      const mobileRefreshToken =
        req.get("x-client-platform") === "mobile"
          ? req.body?.refreshToken
          : undefined;
      const refreshToken =
        mobileRefreshToken ?? req.cookies?.[REFRESH_TOKEN_COOKIE];
      if (refreshToken) {
        await AuthService.logout(refreshToken);
      }
      res.clearCookie(REFRESH_TOKEN_COOKIE, { path: "/" });
      return ApiResponse.success(
        res,
        { message: "Logged out successfully" },
        200,
      );
    } catch (error) {
      logger.error("Error in logout controller:", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status, "Logout Failed", error);
    }
  }

  public static async verifyEmail(req: Request, res: Response) {
    try {
      await AuthService.verifyEmail(req.body);
      return ApiResponse.success(
        res,
        { message: "Email verified successfully" },
        200,
      );
    } catch (error) {
      if (isExpectedAuthFailure(error)) logger.warn("Email verification request rejected", { error });
      else logger.error("Error in verifyEmail controller:", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(
        res,
        message,
        status,
        "Email Verification Failed",
        error,
      );
    }
  }

  public static async resendVerificationEmail(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return ApiResponse.error(
          res,
          "User not authenticated",
          401,
          "Unauthorized",
        );
      }
      await AuthService.resendVerificationEmail(userId);
      return ApiResponse.success(
        res,
        { message: "Verification email sent" },
        200,
      );
    } catch (error) {
      logger.error("Error in resendVerificationEmail controller:", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(
        res,
        message,
        status,
        "Resend Verification Failed",
        error,
      );
    }
  }

  public static async requestPasswordReset(req: Request, res: Response) {
    try {
      await AuthService.requestPasswordReset(req.body);
      return ApiResponse.success(
        res,
        {
          message:
            "If an account exists for this email, a reset link has been sent.",
        },
        200,
      );
    } catch (error) {
      if (isExpectedAuthFailure(error)) logger.warn("Password reset request rejected", { error });
      else logger.error("Error in requestPasswordReset controller:", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(
        res,
        message,
        status,
        "Password Reset Failed",
        error,
      );
    }
  }

  public static async confirmPasswordReset(req: Request, res: Response) {
    try {
      await AuthService.confirmPasswordReset(req.body);
      return ApiResponse.success(
        res,
        { message: "Password reset successfully" },
        200,
      );
    } catch (error) {
      if (isExpectedAuthFailure(error)) logger.warn("Password reset confirmation rejected", { error });
      else logger.error("Error in confirmPasswordReset controller:", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(
        res,
        message,
        status,
        "Password Reset Failed",
        error,
      );
    }
  }
}
