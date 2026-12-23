import { create } from "zustand";
import { api, type Envelope } from "@/lib/api";

export type Professional = {
  id: string;
  userId: string;
  bio: string;
  experienceYears: number;
  availabilityStatus: boolean;
  phone: string | null;
  user: { firstName: string; lastName: string; avatarUrl: string | null };
  serviceCategories: { id: string; name: string }[];
  ratings: { rating: number }[];
};
export type Filters = { serviceCategoryId?: string; minExperience?: number; available?: boolean };

type State = {
  items: Professional[] | null;
  filters: Filters;
  loading: boolean;
  failed: boolean;
  setFilters: (filters: Filters) => void;
  fetch: () => Promise<void>;
  reset: () => void;
};

let latest = 0; // drops responses that arrive after a newer request

export const useProfessionals = create<State>((set, get) => ({
  items: null,
  filters: {},
  loading: false,
  failed: false,
  setFilters: (filters) => {
    set({ filters, items: null });
    void get().fetch();
  },
  fetch: async () => {
    const id = ++latest;
    set({ loading: true, failed: false });
    try {
      const { data } = await api.get<Envelope<Professional[]>>("/technician/search", {
        params: get().filters,
        timeout: 15000,
      });
      if (id === latest) set({ items: data.data, loading: false });
    } catch {
      if (id === latest) set({ failed: true, loading: false });
    }
  },
  reset: () => {
    latest++;
    set({ items: null, filters: {}, loading: false, failed: false });
  },
}));
