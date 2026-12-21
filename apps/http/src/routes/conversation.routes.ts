import { Router } from "express";
import { ConversationController } from "../controllers/conversation.controller";
import { authenticate } from "../middlewares/authenticate";
import { validate, validateParams } from "../middlewares/validate";
import {
  createConversationSchema,
  conversationIdSchema,
  conversationListSchema,
  conversationMessageIdSchema,
  conversationAttachmentIdSchema,
  createMessageSchema,
  messageListSchema,
} from "validations";
import { uploadMessageAttachments } from "../middlewares/upload";
import { conversationActionRateLimit } from "../middlewares/conversation-action-rate-limit";

const router = Router();

router.get(
  "/",
  authenticate,
  validate(conversationListSchema),
  ConversationController.list,
);

router.post(
  "/",
  authenticate,
  validate(createConversationSchema),
  ConversationController.create,
);

router.get(
  "/unread-count",
  authenticate,
  ConversationController.unreadCount,
);

router.get(
  "/:id",
  authenticate,
  validateParams(conversationIdSchema),
  ConversationController.getById,
);

router.get(
  "/:id/messages",
  authenticate,
  validateParams(conversationIdSchema),
  validate(messageListSchema),
  ConversationController.listMessages,
);

router.get(
  "/:id/messages/:messageId",
  authenticate,
  validateParams(conversationMessageIdSchema),
  ConversationController.getMessage,
);

router.get(
  "/:id/messages/:messageId/attachments/:attachmentId",
  authenticate,
  validateParams(conversationAttachmentIdSchema),
  ConversationController.getAttachment,
);

router.post(
  "/:id/messages",
  authenticate,
  validateParams(conversationIdSchema),
  uploadMessageAttachments,
  validate(createMessageSchema),
  ConversationController.sendMessage,
);

router.patch(
  "/:id/read",
  authenticate,
  conversationActionRateLimit,
  validateParams(conversationIdSchema),
  ConversationController.markAsRead,
);

router.patch(
  "/:id/unread",
  authenticate,
  conversationActionRateLimit,
  validateParams(conversationIdSchema),
  ConversationController.markAsUnread,
);

router.put(
  "/:id/pin",
  authenticate,
  conversationActionRateLimit,
  validateParams(conversationIdSchema),
  ConversationController.pin,
);

router.delete(
  "/:id/pin",
  authenticate,
  conversationActionRateLimit,
  validateParams(conversationIdSchema),
  ConversationController.unpin,
);

router.delete(
  "/:id",
  authenticate,
  conversationActionRateLimit,
  validateParams(conversationIdSchema),
  ConversationController.remove,
);

export { router as ConversationRouter };
