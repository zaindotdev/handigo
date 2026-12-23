// src/store/service-requests.ts
import { api, type Envelope } from "@/lib/api";
import { useAuth } from "@/store/auth";
import axios from "axios";
import { create } from "zustand";

export type RequestStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "EXPIRED";

export type ServiceRequest = {
  id: string;
  title: string;
  description: string;
  budget: string;
  status: RequestStatus;
  requestedAt: string;
  serviceCategory: { id: string; name: string };
  bids?: { id: string }[];
};

type Page = { data: ServiceRequest[]; total: number; page: number; limit: number };

const PAGE_SIZE = 10;

async function getPage(page: number, limit: number, status?: RequestStatus): Promise<Page> {
  try {
    const { data } = await api.get<Envelope<Page>>("/service-requests", {
      params: { page, limit, status },
    });
    return data.data;
  } catch (error) {
    // No customer profile yet means there are no requests.
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return { data: [], total: 0, page, limit };
    }
    throw error;
  }
}

type State = {
  recent: ServiceRequest[] | null;
  recentFailed: boolean;
  items: ServiceRequest[] | null;
  total: number;
  page: number;
  status?: RequestStatus;
  loading: boolean;
  failed: boolean;
  fetchRecent: () => Promise<void>;
  load: (status?: RequestStatus) => Promise<void>;
  loadMore: () => Promise<void>;
  reset: () => void;
};

let latest = 0;

const empty = {
  recent: null,
  recentFailed: false,
  items: null,
  total: 0,
  page: 1,
  status: undefined,
  loading: false,
  failed: false,
};

export const useServiceRequests = create<State>()((set, get) => ({
  ...empty,

  fetchRecent: async () => {
    set({ recentFailed: false });
    try {
      const { data } = await getPage(1, 3);
      set({ recent: data });
    } catch {
      set({ recentFailed: true });
    }
  },

  load: async (status) => {
    const request = ++latest;
    const changed = status !== get().status;
    set({ status, loading: true, failed: false, ...(changed && { items: null }) });
    try {
      const { data, total } = await getPage(1, PAGE_SIZE, status);
      if (request === latest) set({ items: data, total, page: 1, loading: false });
    } catch {
      if (request === latest) set({ failed: true, loading: false });
    }
  },

  loadMore: async () => {
    const { items, total, page, status, loading } = get();
    if (loading || !items || items.length >= total) return;
    const request = ++latest;
    set({ loading: true, failed: false });
    try {
      const next = await getPage(page + 1, PAGE_SIZE, status);
      if (request !== latest) return;
      const seen = new Set(items.map((item) => item.id));
      set({
        items: [...items, ...next.data.filter((item) => !seen.has(item.id))],
        total: next.total,
        page: page + 1,
        loading: false,
      });
    } catch {
      if (request === latest) set({ failed: true, loading: false });
    }
  },

  reset: () => {
    latest++;
    set(empty);
  },
}));

useAuth.subscribe((state, previous) => {
  if (previous.user && !state.user) useServiceRequests.getState().reset();
});
