import { create } from "zustand";
import { api, type Envelope } from "@/lib/api";

export type Category = { id: string; name: string; description: string };
type State = { items: Category[] | null; failed: boolean; fetch: () => Promise<void> };

export const useCategories = create<State>((set) => ({
  items: null,
  failed: false,
  fetch: async () => {
    try {
      const { data } = await api.get<Envelope<Category[]>>("/service-categories", {
        timeout: 15000,
      });
      set({ items: data.data, failed: false });
    } catch {
      set({ failed: true });
    }
  },
}));
