// src/store/notifications.ts
import { api, type Envelope } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { create } from "zustand";

export type AppNotification = {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

type ListResponse = Envelope<AppNotification[]> & { meta?: { nextCursor: string | null } };

type State = {
  items: AppNotification[] | null;
  unread: number;
  nextCursor: string | null;
  loading: boolean;
  failed: boolean;
  fetchUnread: () => Promise<void>;
  load: () => Promise<void>;
  loadMore: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  reset: () => void;
};

const empty = { items: null, unread: 0, nextCursor: null, loading: false, failed: false };

export const useNotifications = create<State>()((set, get) => ({
  ...empty,

  fetchUnread: async () => {
    try {
      const { data } = await api.get<Envelope<{ count: number }>>("/notifications/unread-count");
      set({ unread: data.data.count });
    } catch {
      // Keep the last count.
    }
  },

  load: async () => {
    if (get().loading) return;
    set({ loading: true, failed: false });
    try {
      const { data } = await api.get<ListResponse>("/notifications", { params: { limit: 20 } });
      set({ items: data.data, nextCursor: data.meta?.nextCursor ?? null, loading: false });
      await get().fetchUnread();
    } catch {
      set({ failed: true, loading: false });
    }
  },

  loadMore: async () => {
    const { nextCursor, loading, items } = get();
    if (!nextCursor || loading || !items) return;
    set({ loading: true, failed: false });
    try {
      const { data } = await api.get<ListResponse>("/notifications", {
        params: { limit: 20, cursor: nextCursor },
      });
      set({
        items: [...items, ...data.data],
        nextCursor: data.meta?.nextCursor ?? null,
        loading: false,
      });
    } catch {
      set({ failed: true, loading: false });
    }
  },

  // Both update the screen first and reload if the server refuses.
  markRead: async (id) => {
    const target = get().items?.find((n) => n.id === id);
    if (!target || target.readAt) return;
    const readAt = new Date().toISOString();
    set((s) => ({
      items: s.items?.map((n) => (n.id === id ? { ...n, readAt } : n)) ?? null,
      unread: Math.max(0, s.unread - 1),
    }));
    try {
      await api.patch(`/notifications/${id}/read`);
    } catch {
      await get().load();
    }
  },

  markAllRead: async () => {
    const readAt = new Date().toISOString();
    set((s) => ({
      items: s.items?.map((n) => ({ ...n, readAt: n.readAt ?? readAt })) ?? null,
      unread: 0,
    }));
    try {
      await api.post("/notifications/read-all");
    } catch {
      await get().load();
    }
  },

  reset: () => set(empty),
}));

useAuth.subscribe((state, previous) => {
  if (previous.user && !state.user) useNotifications.getState().reset();
});
