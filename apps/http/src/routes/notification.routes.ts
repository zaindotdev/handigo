import { Router } from "express";
import {
  registerPushTokenSchema,
  notificationIdSchema,
  notificationListSchema,
  notificationPreferenceSchema,
  notificationTestSchema,
  unregisterPushTokenSchema,
} from "validations";
import { NotificationController } from "../controllers/notification.controller";
import { authenticate } from "../middlewares/authenticate";
import { validate } from "../middlewares/validate";
import { validateParams } from "../middlewares/validate";

const router = Router();

router.use(authenticate);
router.get("/", validate(notificationListSchema), NotificationController.list);
if (process.env.NODE_ENV !== "production") {
  router.post("/test", validate(notificationTestSchema), NotificationController.test);
}
router.get("/unread-count", NotificationController.unreadCount);
router.get("/app-badge-count", NotificationController.appBadgeCount);
router.patch("/:id/read", validateParams(notificationIdSchema), NotificationController.markRead);
router.post("/read-all", NotificationController.markAllRead);
router.get("/preferences", NotificationController.preferences);
router.put("/preferences", validate(notificationPreferenceSchema), NotificationController.updatePreferences);
router.post(
  "/push-token",
  validate(registerPushTokenSchema),
  NotificationController.registerPushToken,
);
router.delete(
  "/push-token",
  validate(unregisterPushTokenSchema),
  NotificationController.unregisterPushToken,
);

// Backwards-compatible aliases for existing mobile builds.
router.post(
  "/push-tokens",
  validate(registerPushTokenSchema),
  NotificationController.registerPushToken,
);
router.delete(
  "/push-tokens",
  validate(unregisterPushTokenSchema),
  NotificationController.unregisterPushToken,
);
router.delete(
  "/:id",
  validateParams(notificationIdSchema),
  NotificationController.remove,
);

export { router as NotificationRouter };
