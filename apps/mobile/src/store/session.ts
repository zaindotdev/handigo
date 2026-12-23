import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type Role = "customer" | "pro";

type Session = {
  hydrated: boolean;
  onboarded: boolean;
  signedIn: boolean;
  role: Role;
  chooseRole: (role: Role) => void;
  signIn: () => void;
  signOut: () => void;
};

export const useSession = create<Session>()(
  persist(
    (set) => ({
      hydrated: false,
      onboarded: false,
      signedIn: false,
      role: "customer",
      chooseRole: (role) => set({ role, onboarded: true }),
      signIn: () => set({ signedIn: true }),
      signOut: () => set({ signedIn: false }),
    }),
    {
      name: "handigo-session",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ onboarded, signedIn, role }) => ({ onboarded, signedIn, role }),
      onRehydrateStorage: () => () => useSession.setState({ hydrated: true }),
    },
  ),
);

export const homeFor = (role: Role) =>
  role === "pro" ? ("/(pro)/jobs" as const) : ("/(customer)/home" as const);
