// src/store/professionals.ts
import { api, type Envelope } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { create } from "zustand";

export type Professional = {
  id: string;
  userId: string;
  bio: string;
  experienceYears: number;
  availabilityStatus: boolean;
  phone: string | null;
  distanceMeters: number | null;
  user: { firstName: string; lastName: string; avatarUrl: string | null };
  serviceCategories: { id: string; name: string }[];
  ratings: { rating: number }[];
  verification: { status: "PENDING" | "APPROVED" | "REJECTED" } | null;
  address: { city: string } | null;
};

export type Filters = {
  serviceCategoryId?: string;
  availableOnly: boolean;
  minExperience?: number;
  /** Set together with coords. The server needs all three. */
  radiusKm?: number;
  coords?: { latitude: number; longitude: number };
};

export const NO_FILTERS: Filters = { availableOnly: false };

export const countFilters = (f: Filters) =>
  [f.serviceCategoryId, f.availableOnly, f.minExperience, f.radiusKm].filter(Boolean).length;

type State = {
  results: Professional[] | null;
  query: string;
  filters: Filters;
  loading: boolean;
  failed: boolean;
  setQuery: (query: string) => void;
  setFilters: (filters: Filters) => void;
  search: () => Promise<void>;
  reset: () => void;
};

// A slow earlier search must not overwrite a newer one.
let latest = 0;

export const useProfessionals = create<State>()((set, get) => ({
  results: null,
  query: "",
  filters: NO_FILTERS,
  loading: false,
  failed: false,

  setQuery: (query) => set({ query }),

  setFilters: (filters) => {
    set({ filters, results: null });
    void get().search();
  },

  search: async () => {
    const request = ++latest;
    const { serviceCategoryId, availableOnly, minExperience, radiusKm, coords } = get().filters;
    set({ loading: true, failed: false });
    try {
      const { data } = await api.get<Envelope<Professional[]>>("/technician/search", {
        params: {
          serviceCategoryId,
          available: availableOnly ? true : undefined,
          minExperience,
          ...(radiusKm && coords && { radiusKm, ...coords }),
        },
      });
      if (request === latest) set({ results: data.data, loading: false });
    } catch {
      if (request === latest) set({ failed: true, loading: false });
    }
  },

  reset: () => {
    latest++;
    set({ results: null, query: "", filters: NO_FILTERS, loading: false, failed: false });
  },
}));

/** The search endpoint has no text parameter, so names and skills are matched here. */
export function matchProfessionals(list: Professional[], query: string) {
  const term = query.trim().toLowerCase();
  if (!term) return list;
  return list.filter((p) =>
    [p.user.firstName, p.user.lastName, p.bio, ...p.serviceCategories.map((c) => c.name)]
      .join(" ")
      .toLowerCase()
      .includes(term),
  );
}

useAuth.subscribe((state, previous) => {
  if (previous.user && !state.user) useProfessionals.getState().reset();
});
