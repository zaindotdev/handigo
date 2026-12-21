import { api } from "@/lib/api";
import { MutationResult, authHeaders, unwrap } from "./helper";

export interface ConversationParticipant {
  userId: string;
  lastReadAt: string | null;
  pinnedAt?: string | null;
  clearedAt?: string | null;
  markedUnread?: boolean;
  user: {
    firstName: string;
    lastName: string;
    role: "CUSTOMER" | "TECHNICIAN" | "ADMIN";
    technicianProfile?: { ratings: { rating: number }[] } | null;
  };
}

export interface MessageAttachment {
  id: string;
  messageId?: string;
  url: string;
  name: string;
  mimeType: string;
  size: number;
  publicId?: string;
  createdAt?: string;
}

export interface ConversationMessage {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  createdAt: string;
  deliveredAt: string | null;
  readAt: string | null;
  attachments: MessageAttachment[];
}

interface InboxState {
  pinnedAt: string | null;
  clearedAt: string | null;
  markedUnread: boolean;
  stateUpdatedAt: string | null;
}

export interface ConversationSummary extends InboxState {
  id: string;
  serviceRequestId: string | null;
  updatedAt: string;
  createdAt: string;
  participants: ConversationParticipant[];
  messages: ConversationMessage[];
  serviceRequest: { id: string; title: string; status: string } | null;
  unreadCount: number;
}

export interface ConversationDetail extends InboxState {
  id: string;
  serviceRequestId: string | null;
  createdAt: string;
  updatedAt: string;
  participants: ConversationParticipant[];
  serviceRequest: { id: string; title: string; status: string } | null;
}

export interface ParticipantState {
  id: string;
  conversationId: string;
  userId: string;
  lastReadAt: string | null;
  pinnedAt: string | null;
  clearedAt: string | null;
  markedUnread: boolean;
  joinedAt: string;
  leftAt: string | null;
  updatedAt: string;
}

export interface ConversationActionResult {
  participant: ParticipantState;
  unreadTotal: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export const getConversations = async (
  page = 1,
  limit = 20,
): Promise<MutationResult<PaginatedResult<ConversationSummary>>> =>
  unwrap(
    api.get<{ data: PaginatedResult<ConversationSummary> }>("/conversations", {
      params: { page, limit },
      headers: authHeaders(),
    }),
  );

export const getConversationById = async (
  conversationId: string,
): Promise<MutationResult<ConversationDetail>> =>
  unwrap(
    api.get<{ data: ConversationDetail }>(`/conversations/${conversationId}`, {
      headers: authHeaders(),
    }),
  );

export const createConversation = async (
  serviceRequestId: string,
): Promise<MutationResult<ConversationDetail>> =>
  unwrap(
    api.post<{ data: ConversationDetail }>(
      "/conversations",
      { serviceRequestId },
      { headers: authHeaders() },
    ),
  );

export const getOrCreateDirectConversation = async (
  targetUserId: string,
): Promise<MutationResult<ConversationDetail>> =>
  unwrap(
    api.post<{ data: ConversationDetail }>(
      "/conversations",
      { targetUserId },
      { headers: authHeaders() },
    ),
  );

export const getUnreadCount = async (): Promise<
  MutationResult<{ count: number }>
> =>
  unwrap(
    api.get<{ data: { count: number } }>("/conversations/unread-count", {
      headers: authHeaders(),
    }),
  );

export const markConversationAsRead = async (
  conversationId: string,
): Promise<MutationResult<ConversationActionResult>> =>
  unwrap(
    api.patch<{ data: ConversationActionResult }>(
      `/conversations/${conversationId}/read`,
      {},
      { headers: authHeaders() },
    ),
  );

export const markConversationAsUnread = async (
  conversationId: string,
): Promise<MutationResult<ConversationActionResult>> =>
  unwrap(
    api.patch<{ data: ConversationActionResult }>(
      `/conversations/${conversationId}/unread`,
      {},
      { headers: authHeaders() },
    ),
  );

export const pinConversation = async (
  conversationId: string,
): Promise<MutationResult<ConversationActionResult>> =>
  unwrap(
    api.put<{ data: ConversationActionResult }>(
      `/conversations/${conversationId}/pin`,
      {},
      { headers: authHeaders() },
    ),
  );

export const unpinConversation = async (
  conversationId: string,
): Promise<MutationResult<ConversationActionResult>> =>
  unwrap(
    api.delete<{ data: ConversationActionResult }>(
      `/conversations/${conversationId}/pin`,
      { headers: authHeaders() },
    ),
  );

// Clears the chat for the current user only. The other person keeps it.
export const clearConversation = async (
  conversationId: string,
): Promise<MutationResult<ConversationActionResult>> =>
  unwrap(
    api.delete<{ data: ConversationActionResult }>(
      `/conversations/${conversationId}`,
      { headers: authHeaders() },
    ),
  );

export interface GetMessagesQuery {
  page?: number;
  limit?: number;
  before?: string;
  cursor?: string;
}

export const getMessages = async (
  conversationId: string,
  query: GetMessagesQuery = {},
): Promise<MutationResult<ConversationMessage[]>> => {
  const params = new URLSearchParams(
    Object.entries(query).reduce<Record<string, string>>(
      (acc, [key, value]) => {
        if (value !== undefined) acc[key] = String(value);
        return acc;
      },
      {},
    ),
  );

  return unwrap(
    api.get<{ data: ConversationMessage[] }>(
      `/conversations/${conversationId}/messages?${params}`,
      { headers: authHeaders() },
    ),
  );
};

export const getMessage = async (
  conversationId: string,
  messageId: string,
): Promise<MutationResult<ConversationMessage>> =>
  unwrap(
    api.get<{ data: ConversationMessage }>(
      `/conversations/${conversationId}/messages/${messageId}`,
      { headers: authHeaders() },
    ),
  );

export const getMessageAttachment = async (
  conversationId: string,
  messageId: string,
  attachmentId: string,
): Promise<MutationResult<MessageAttachment>> =>
  unwrap(
    api.get<{ data: MessageAttachment }>(
      `/conversations/${conversationId}/messages/${messageId}/attachments/${attachmentId}`,
      { headers: authHeaders() },
    ),
  );

export const sendMessage = async (
  conversationId: string,
  content: string,
  attachments: File[] = [],
): Promise<MutationResult<ConversationMessage>> => {
  const formData = new FormData();
  formData.append("content", content);
  attachments.forEach((attachment) =>
    formData.append("attachments", attachment),
  );

  return unwrap(
    api.post<{ data: ConversationMessage }>(
      `/conversations/${conversationId}/messages`,
      formData,
      {
        headers: {
          ...authHeaders(),
          "Content-Type": "multipart/form-data",
        },
      },
    ),
  );
};