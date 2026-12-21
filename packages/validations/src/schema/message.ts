// message.ts

import z from "zod";
import { paginationSchema } from "./common";

export const createMessageSchema = z.object({
  content: z.string().trim().max(5000, "Message is too long").default(""),
});

export const messageIdSchema = z.object({
  id: z.string().uuid(),
});

export const messageListSchema = paginationSchema.extend({
  before: z.coerce.date().optional(),
  cursor: z.string().uuid().optional(),
});

export type CreateMessageInput = z.infer<typeof createMessageSchema>;
export type MessageIdInput = z.infer<typeof messageIdSchema>;
export type MessageListQuery = z.infer<typeof messageListSchema>;
