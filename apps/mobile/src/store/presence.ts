import { create } from "zustand";

type State = {
  /** By user id. Missing means we don't know yet. */
  online: Record<string, boolean>;
  /** By conversation id: true while the other person is typing. */
  typing: Record<string, boolean>;
};

export const usePresence = create<State>(() => ({ online: {}, typing: {} }));
