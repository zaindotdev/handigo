// src/store/service-categories.ts
import { api, type Envelope } from "@/lib/api";
import { create } from "zustand";

export type Category = { id: string; name: string; description: string };

type State = {
  categories: Category[] | null;
  loading: boolean;
  failed: boolean;
  fetch: () => Promise<void>;
};

export const useServiceCategories = create<State>()((set, get) => ({
  categories: null,
  loading: false,
  failed: false,

  fetch: async () => {
    if (get().loading) return;
    set({ loading: true, failed: false });
    try {
      const { data } = await api.get<Envelope<Category[]>>("/service-categories");
      set({ categories: data.data, loading: false });
    } catch {
      set({ failed: true, loading: false });
    }
  },
}));
