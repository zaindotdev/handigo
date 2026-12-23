// src/store/search-suggestions.ts
import { api, type Envelope } from "@/lib/api";
import { useAuth } from "@/store/auth";
import type { Professional } from "@/store/professionals";
import type { Category } from "@/store/service-categories";
import * as SecureStore from "expo-secure-store";
import { create } from "zustand";

const RECENT_KEY = "handigo.recentSearches";
const MAX_RECENT = 5;
const MAX_SHOWN = 7;

export type Suggestion =
  | { kind: "recent"; key: string; label: string }
  | { kind: "category"; key: string; label: string; categoryId: string }
  | { kind: "person"; key: string; label: string; avatarUrl: string | null };

type State = {
  /** Every professional, unfiltered, so filters don't narrow the suggestions. */
  people: Professional[];
  recent: string[];
  load: () => Promise<void>;
  remember: (term: string) => void;
  forget: (term: string) => void;
};

let loading = false;
let loadedAt = 0;

const persist = (recent: string[]) =>
  void SecureStore.setItemAsync(RECENT_KEY, JSON.stringify(recent));

export const useSearchSuggestions = create<State>()((set, get) => ({
  people: [],
  recent: [],

  load: async () => {
    if (loading || Date.now() - loadedAt < 60_000) return;
    loading = true;
    try {
      const saved = await SecureStore.getItemAsync(RECENT_KEY);
      if (saved) set({ recent: JSON.parse(saved) as string[] });
      const { data } = await api.get<Envelope<Professional[]>>("/technician/search");
      set({ people: data.data });
      loadedAt = Date.now();
    } catch {
      // Categories and recent searches still work without this.
    } finally {
      loading = false;
    }
  },

  remember: (term) => {
    const value = term.trim();
    if (!value) return;
    const others = get().recent.filter((r) => r.toLowerCase() !== value.toLowerCase());
    const recent = [value, ...others].slice(0, MAX_RECENT);
    set({ recent });
    persist(recent);
  },

  forget: (term) => {
    const recent = get().recent.filter((r) => r !== term);
    set({ recent });
    persist(recent);
  },
}));

/** Lower is better: starts the text, then starts a word, then appears anywhere. */
function score(label: string, term: string) {
  const text = label.toLowerCase();
  if (text.startsWith(term)) return 0;
  if (text.split(/\s+/).some((word) => word.startsWith(term))) return 1;
  return term.length >= 3 && text.includes(term) ? 2 : null;
}

export function buildSuggestions(
  query: string,
  { recent, people }: Pick<State, "recent" | "people">,
  categories: Category[],
): Suggestion[] {
  const term = query.trim().toLowerCase();
  const recents: Suggestion[] = recent.map((label) => ({
    kind: "recent",
    key: `recent:${label}`,
    label,
  }));
  if (!term) return recents;

  const candidates: Suggestion[] = [
    ...recents,
    ...categories.map(
      (c): Suggestion => ({ kind: "category", key: `category:${c.id}`, label: c.name, categoryId: c.id }),
    ),
    ...people.map(
      (p): Suggestion => ({
        kind: "person",
        key: `person:${p.id}`,
        label: `${p.user.firstName} ${p.user.lastName}`.trim(),
        avatarUrl: p.user.avatarUrl,
      }),
    ),
  ];

  const ranked = candidates
    .map((item, order) => ({ item, order, rank: score(item.label, term) }))
    .filter((c): c is { item: Suggestion; order: number; rank: number } => c.rank !== null)
    .sort((a, b) => a.rank - b.rank || a.order - b.order);

  // A recent search that repeats a category or name is shown once.
  const seen = new Set<string>();
  return ranked
    .map((c) => c.item)
    .filter((item) => {
      const label = item.label.toLowerCase();
      if (seen.has(label)) return false;
      seen.add(label);
      return true;
    })
    .slice(0, MAX_SHOWN);
}

useAuth.subscribe((state, previous) => {
  if (previous.user && !state.user) {
    loadedAt = 0;
    useSearchSuggestions.setState({ people: [], recent: [] });
    void SecureStore.deleteItemAsync(RECENT_KEY);
  }
});
