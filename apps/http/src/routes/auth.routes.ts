import { Router } from "express";

import { AuthController } from "../controllers/auth.controller";
import { authenticate } from "../middlewares/authenticate";
import { validate } from "../middlewares/validate";
import { upload } from "../middlewares/upload";
import { AccountDeletionController } from "../controllers/account-deletion.controller";
import { createAuthRateLimit } from "../middlewares/auth-rate-limit";
import { redis } from "../libs/redis";

import {
  registerSchema,
  loginSchema,
  changePasswordSchema,
  confirmPasswordResetSchema,
  verifyEmailSchema,
  requestPasswordResetSchema,
  updateAccountSchema,
  socialAuthExchangeSchema,
  appleNativeAuthStartSchema,
  appleNativeAuthSchema,
  requestAccountDeletionSchema,
} from "validations";

const router = Router();

// Public
router.post(
  "/register",
  createAuthRateLimit("register", redis),
  validate(registerSchema),
  AuthController.register,
);

router.post(
  "/login",
  createAuthRateLimit("login", redis),
  validate(loginSchema),
  AuthController.login,
);

router.get("/oauth/:provider", AuthController.startSocialLogin);

router.get("/oauth/:provider/callback", AuthController.socialLoginCallback);
router.post("/oauth/:provider/callback", AuthController.socialLoginCallback);

router.post(
  "/oauth/exchange",
  validate(socialAuthExchangeSchema),
  AuthController.exchangeSocialLogin,
);

router.post(
  "/apple/native/nonce",
  validate(appleNativeAuthStartSchema),
  AuthController.createAppleNativeNonce,
);

router.post(
  "/apple/native",
  validate(appleNativeAuthSchema),
  AuthController.nativeAppleLogin,
);

router.post("/refresh", AuthController.refreshTokens);

router.post(
  "/verify-email",
  validate(verifyEmailSchema),
  AuthController.verifyEmail,
);

router.post(
  "/password-reset",
  createAuthRateLimit("password-reset", redis),
  validate(requestPasswordResetSchema),
  AuthController.requestPasswordReset,
);

router.post(
  "/password-reset/confirm",
  validate(confirmPasswordResetSchema),
  AuthController.confirmPasswordReset,
);

// Authenticated
router.post("/logout", authenticate, AuthController.logout);

router.get("/me", authenticate, AuthController.getMe);

router.post(
  "/change-password",
  authenticate,
  validate(changePasswordSchema),
  AuthController.changePassword,
);

router.put(
  "/update-account",
  authenticate,
  validate(updateAccountSchema),
  AuthController.updateAccount,
);

router.put(
  "/avatar",
  authenticate,
  upload.single("avatar"),
  AuthController.updateAvatar,
);

router.post(
  "/verify-email/resend",
  authenticate,
  AuthController.resendVerificationEmail,
);

router.get(
  "/account-deletion",
  authenticate,
  AccountDeletionController.get,
);

router.post(
  "/account-deletion",
  authenticate,
  validate(requestAccountDeletionSchema),
  AccountDeletionController.request,
);

router.delete(
  "/account-deletion",
  authenticate,
  AccountDeletionController.cancel,
);

export { router as AuthRouter };
