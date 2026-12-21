import { Router } from "express";
import {
  adminIdSchema,
  adminUserListSchema,
  adminVerificationListSchema,
  disputeIdSchema,
  disputeListSchema,
  resolveDisputeSchema,
  reviewDisputeSchema,
  reviewVerificationByIdSchema,
  updateUserStatusSchema,
} from "validations";
import { AdminController } from "../controllers/admin.controller";
import { authenticate } from "../middlewares/authenticate";
import { requireRole } from "../middlewares/requireRole";
import { validate, validateParams } from "../middlewares/validate";

const router = Router();

router.use(authenticate, requireRole("ADMIN"));
router.get("/dashboard", AdminController.dashboard);
router.get("/users", validate(adminUserListSchema), AdminController.listUsers);
router.get(
  "/users/:id",
  validateParams(adminIdSchema),
  AdminController.getUser,
);
router.patch(
  "/users/:id/status",
  validateParams(adminIdSchema),
  validate(updateUserStatusSchema),
  AdminController.updateUserStatus,
);
router.get(
  "/verifications",
  validate(adminVerificationListSchema),
  AdminController.listVerifications,
);
router.patch(
  "/verifications/:id",
  validateParams(adminIdSchema),
  validate(reviewVerificationByIdSchema),
  AdminController.reviewVerification,
);
router.get(
  "/disputes",
  validate(disputeListSchema),
  AdminController.listDisputes,
);
router.get(
  "/disputes/:id",
  validateParams(disputeIdSchema),
  AdminController.getDispute,
);
router.patch(
  "/disputes/:id/review",
  validateParams(disputeIdSchema),
  validate(reviewDisputeSchema),
  AdminController.reviewDispute,
);
router.patch(
  "/disputes/:id/resolve",
  validateParams(disputeIdSchema),
  validate(resolveDisputeSchema),
  AdminController.resolveDispute,
);

export { router as AdminRouter };
