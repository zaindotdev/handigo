import { create } from "zustand";
import { api, type Envelope } from "@/lib/api";
import type { LocalFile } from "@/lib/attachments";

export type Attachment = {
  id: string;
  url: string;
  name: string;
  mimeType: string;
  size: number;
};
export type Message = {
  id: string;
  senderId: string;
  content: string;
  createdAt: string;
  deliveredAt: string | null;
  readAt: string | null;
  attachments?: Attachment[];
};
export type MessageStatus = {
  conversationId: string;
  messageIds: string[];
  status: "DELIVERED" | "READ";
  occurredAt: string;
};
export type Conversation = {
  id: string;
  unreadCount: number;
  markedUnread?: boolean;
  messages: Message[];
  participants: {
    userId: string;
    user: { firstName: string; lastName: string; avatarUrl: string | null };
  }[];
  serviceRequest: { title: string } | null;
};

type State = {
  conversations: Conversation[] | null;
  threads: Record<string, Message[]>; // newest first
  hasOlder: Record<string, boolean>;
  listFailed: boolean;
  threadFailed: boolean;
  unreadTotal: number;
  fetchUnread: () => Promise<void>;
  fetchConversations: () => Promise<void>;
  fetchMessages: (id: string, older?: boolean) => Promise<void>;
  send: (id: string, content: string, files?: LocalFile[]) => Promise<boolean>;
  markRead: (id: string) => Promise<void>;
  applyStatus: (event: MessageStatus) => void;
  reset: () => void;
};

const PAGE = 30;
let session = 0; // drops responses that arrive after logout

// A slow response must never take a tick back, so the timestamps only move forward.
const merge = (a: Message[], b: Message[]) => {
  const byId = new Map<string, Message>();
  for (const m of [...a, ...b]) {
    const seen = byId.get(m.id);
    byId.set(m.id, {
      ...m,
      deliveredAt: m.deliveredAt ?? seen?.deliveredAt ?? null,
      readAt: m.readAt ?? seen?.readAt ?? null,
    });
  }
  return [...byId.values()].sort((x, y) => y.createdAt.localeCompare(x.createdAt));
};

export const useMessages = create<State>((set, get) => ({
  conversations: null,
  threads: {},
  hasOlder: {},
  listFailed: false,
  threadFailed: false,
  unreadTotal: 0,
  fetchUnread: async () => {
    const at = session;
    try {
      const { data } = await api.get<Envelope<{ count: number }>>("/conversations/unread-count");
      if (at === session) set({ unreadTotal: data.data.count });
    } catch {
      // Keep the last count.
    }
  },
  fetchConversations: async () => {
    const at = session;
    void get().fetchUnread(); // keeps the tab badge in step with the list
    try {
      const { data } = await api.get<Envelope<{ data: Conversation[] }>>("/conversations", {
        params: { page: 1, limit: 50 },
        timeout: 15000,
      });
      if (at === session) set({ conversations: data.data.data, listFailed: false });
    } catch {
      if (at === session) set({ listFailed: true });
    }
  },
  fetchMessages: async (id, older = false) => {
    const at = session;
    const current = get().threads[id] ?? [];
    try {
      const { data } = await api.get<Envelope<Message[]>>(`/conversations/${id}/messages`, {
        params: { limit: PAGE, ...(older && { before: current.at(-1)?.createdAt }) },
        timeout: 15000,
      });
      if (at !== session) return;
      set((s) => ({
        threads: { ...s.threads, [id]: merge(s.threads[id] ?? [], data.data) },
        // Polling must not reopen paging that already reached the start.
        hasOlder:
          older || s.hasOlder[id] === undefined
            ? { ...s.hasOlder, [id]: data.data.length === PAGE }
            : s.hasOlder,
        threadFailed: false,
      }));
    } catch {
      if (at === session) set({ threadFailed: true });
    }
  },
  send: async (id, content, files = []) => {
    const at = session;
    let body: FormData | { content: string } = { content };
    if (files.length) {
      body = new FormData();
      body.append("content", content);
      // React Native uploads a file from its { uri, name, type }
      for (const { uri, name, type } of files) {
        body.append("attachments", { uri, name, type } as unknown as Blob);
      }
    }
    try {
      const { data } = await api.post<Envelope<Message>>(
        `/conversations/${id}/messages`,
        body,
        // Uploads need far longer than a text message
        files.length
          ? { headers: { "Content-Type": "multipart/form-data" }, timeout: 120_000 }
          : undefined,
      );
      if (at === session) {
        set((s) => ({ threads: { ...s.threads, [id]: merge(s.threads[id] ?? [], [data.data]) } }));
      }
      return true;
    } catch {
      return false;
    }
  },
  markRead: async (id) => {
    const at = session;
    try {
      const { data } = await api.patch<Envelope<{ unreadTotal: number }>>(
        `/conversations/${id}/read`,
      );
      if (at === session) set({ unreadTotal: data.data.unreadTotal });
    } catch {
      // The unread badge stays until the next visit.
    }
  },
  applyStatus: ({ conversationId, messageIds, status, occurredAt }) => {
    const ids = new Set(messageIds);
    const update = (m: Message): Message =>
      ids.has(m.id)
        ? {
            ...m,
            deliveredAt: m.deliveredAt ?? occurredAt,
            readAt: status === "READ" ? (m.readAt ?? occurredAt) : m.readAt,
          }
        : m;
    set((s) => ({
      threads: s.threads[conversationId]
        ? { ...s.threads, [conversationId]: s.threads[conversationId].map(update) }
        : s.threads,
      conversations:
        s.conversations?.map((c) =>
          c.id === conversationId ? { ...c, messages: c.messages.map(update) } : c,
        ) ?? null,
    }));
  },
  reset: () => {
    session++;
    set({
      conversations: null,
      threads: {},
      hasOlder: {},
      listFailed: false,
      threadFailed: false,
      unreadTotal: 0,
    });
  },
}));
