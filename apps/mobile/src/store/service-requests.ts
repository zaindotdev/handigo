import { create } from "zustand";
import { api, type Envelope } from "@/lib/api";

export type ServiceRequest = {
  id: string;
  title: string;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "EXPIRED";
  budget: string;
  requestedAt: string;
  serviceCategory: { name: string };
  bids?: { id: string }[];
};
type Page = { data: ServiceRequest[]; total: number; page: number; limit: number };

type State = {
  items: ServiceRequest[] | null;
  total: number;
  page: number;
  loading: boolean;
  failed: boolean;
  fetch: () => Promise<void>;
  fetchMore: () => Promise<void>;
  reset: () => void;
};

let latest = 0;

export const useServiceRequests = create<State>((set, get) => {
  const load = async (page: number) => {
    const id = ++latest;
    set({ loading: true, failed: false });
    try {
      const { data } = await api.get<Envelope<Page>>("/service-requests", {
        params: { page, limit: 20 },
        timeout: 15000,
      });
      if (id !== latest) return;
      const next = data.data;
      const prev = page === 1 ? [] : (get().items ?? []);
      const seen = new Set(prev.map((r) => r.id));
      set({
        items: [...prev, ...next.data.filter((r) => !seen.has(r.id))],
        total: next.total,
        page,
        loading: false,
      });
    } catch {
      if (id === latest) set({ failed: true, loading: false });
    }
  };
  return {
    items: null,
    total: 0,
    page: 1,
    loading: false,
    failed: false,
    fetch: () => load(1),
    fetchMore: async () => {
      const { loading, items, total, page } = get();
      if (!loading && items && items.length < total) await load(page + 1);
    },
    reset: () => {
      latest++;
      set({ items: null, total: 0, page: 1, loading: false, failed: false });
    },
  };
});
