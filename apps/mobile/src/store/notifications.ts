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
  data?: { conversationId?: string; serviceRequestId?: string; jobId?: string } | null;
};

type ListResponse = Envelope<AppNotification[]> & { meta?: { nextCursor: string | null } };

type State = {
  items: AppNotification[] | null;
  unread: number;
  nextCursor: string | null;
  loading: boolean;
  failed: boolean;
  loadingMore: boolean;
  moreFailed: boolean;
  fetchUnread: () => Promise<void>;
  load: () => Promise<void>;
  loadMore: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  remove: (ids: string[]) => Promise<void>;
  reset: () => void;
};

const empty = {
  items: null,
  unread: 0,
  nextCursor: null,
  loading: false,
  failed: false,
  loadingMore: false,
  moreFailed: false,
};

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
    set({ loading: true, failed: false, moreFailed: false });
    try {
      const { data } = await api.get<ListResponse>("/notifications", { params: { limit: 20 } });
      set({ items: data.data, nextCursor: data.meta?.nextCursor ?? null, loading: false });
      await get().fetchUnread();
    } catch {
      set({ failed: true, loading: false });
    }
  },

  loadMore: async () => {
    const { nextCursor, loading, loadingMore, items } = get();
    if (!nextCursor || loading || loadingMore || !items) return;
    set({ loadingMore: true, moreFailed: false });
    try {
      const { data } = await api.get<ListResponse>("/notifications", {
        params: { limit: 20, cursor: nextCursor },
      });
      // The list was refreshed while this page was loading, so drop the page.
      if (get().nextCursor !== nextCursor) return set({ loadingMore: false });
      set((s) => {
        const known = new Set(s.items?.map((n) => n.id));
        return {
          items: [...(s.items ?? []), ...data.data.filter((n) => !known.has(n.id))],
          nextCursor: data.meta?.nextCursor ?? null,
          loadingMore: false,
        };
      });
    } catch {
      set({ moreFailed: true, loadingMore: false });
    }
  },

  // These update the screen first and reload if the server refuses.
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

  remove: async (ids) => {
    const gone = new Set(ids);
    set((s) => {
      const items = s.items?.filter((n) => !gone.has(n.id)) ?? null;
      const removedUnread = s.items?.filter((n) => gone.has(n.id) && !n.readAt).length ?? 0;
      // The server pages from the cursor row, so it must not be a deleted one.
      const nextCursor =
        s.nextCursor && gone.has(s.nextCursor) ? (items?.at(-1)?.id ?? null) : s.nextCursor;
      return { items, nextCursor, unread: Math.max(0, s.unread - removedUnread) };
    });
    try {
      await Promise.all(ids.map((id) => api.delete(`/notifications/${id}`)));
      if (!get().items?.length) await get().load();
    } catch {
      await get().load();
    }
  },

  reset: () => set(empty),
}));

useAuth.subscribe((state, previous) => {
  if (previous.user && !state.user) useNotifications.getState().reset();
});
