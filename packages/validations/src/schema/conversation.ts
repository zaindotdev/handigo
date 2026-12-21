// conversation.ts

import z from "zod";
import { paginationSchema } from "./common";

export const createConversationSchema = z
  .object({
    serviceRequestId: z.string().uuid().optional(),
    targetUserId: z.string().uuid().optional(),
  })
  .refine(
    ({ serviceRequestId, targetUserId }) =>
      Boolean(serviceRequestId) !== Boolean(targetUserId),
    {
      message: "Provide either a service request ID or a target user ID",
    },
  );

export const conversationIdSchema = z.object({
  id: z.string().uuid(),
});

export const conversationMessageIdSchema = conversationIdSchema.extend({
  messageId: z.string().uuid(),
});

export const conversationAttachmentIdSchema = conversationMessageIdSchema.extend({
  attachmentId: z.string().uuid(),
});

export const conversationListSchema = paginationSchema;

export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type ConversationIdInput = z.infer<typeof conversationIdSchema>;
export type ConversationListQuery = z.infer<typeof conversationListSchema>;
