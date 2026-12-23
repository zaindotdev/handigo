import { create } from "zustand";
import { api, type Envelope } from "@/lib/api";

export type Message = { id: string; senderId: string; content: string; createdAt: string };
export type Conversation = {
  id: string;
  unreadCount: number;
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
  fetchConversations: () => Promise<void>;
  fetchMessages: (id: string, older?: boolean) => Promise<void>;
  send: (id: string, content: string) => Promise<boolean>;
  markRead: (id: string) => Promise<void>;
  reset: () => void;
};

const PAGE = 30;
let session = 0; // drops responses that arrive after logout

const merge = (a: Message[], b: Message[]) =>
  [...new Map([...a, ...b].map((m) => [m.id, m])).values()].sort((x, y) =>
    y.createdAt.localeCompare(x.createdAt),
  );

export const useMessages = create<State>((set, get) => ({
  conversations: null,
  threads: {},
  hasOlder: {},
  listFailed: false,
  threadFailed: false,
  fetchConversations: async () => {
    const at = session;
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
  send: async (id, content) => {
    const at = session;
    try {
      const { data } = await api.post<Envelope<Message>>(`/conversations/${id}/messages`, {
        content,
      });
      if (at === session) {
        set((s) => ({ threads: { ...s.threads, [id]: merge(s.threads[id] ?? [], [data.data]) } }));
      }
      return true;
    } catch {
      return false;
    }
  },
  markRead: async (id) => {
    try {
      await api.patch(`/conversations/${id}/read`);
    } catch {
      // The unread badge stays until the next visit.
    }
  },
  reset: () => {
    session++;
    set({ conversations: null, threads: {}, hasOlder: {}, listFailed: false, threadFailed: false });
  },
}));
