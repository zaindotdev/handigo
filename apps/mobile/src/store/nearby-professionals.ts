// src/store/nearby-professionals.ts
import { api, type Envelope } from "@/lib/api";
import { useAuth } from "@/store/auth";
import type { Professional } from "@/store/professionals";
import * as Location from "expo-location";
import { create } from "zustand";

const RADIUS_KM = 25;

type Status = "idle" | "loading" | "ask" | "blocked" | "ready" | "failed";

type State = {
  people: Professional[];
  status: Status;
  /** Pass prompt only from a button, so opening the app never shows a permission dialog. */
  fetch: (prompt?: boolean) => Promise<void>;
};

export const useNearbyProfessionals = create<State>()((set, get) => ({
  people: [],
  status: "idle",

  fetch: async (prompt = false) => {
    if (get().status === "loading") return;
    const hadResults = get().status === "ready";
    if (!hadResults) set({ status: "loading" });

    try {
      let permission = await Location.getForegroundPermissionsAsync();
      if (!permission.granted && prompt && permission.canAskAgain) {
        permission = await Location.requestForegroundPermissionsAsync();
      }
      if (!permission.granted) {
        set({ people: [], status: permission.canAskAgain ? "ask" : "blocked" });
        return;
      }

      const position =
        (await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 })) ??
        (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));

      const { data } = await api.get<Envelope<Professional[]>>("/technician/search", {
        params: {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          radiusKm: RADIUS_KM,
        },
      });
      set({ people: data.data, status: "ready" });
    } catch {
      set({ status: hadResults ? "ready" : "failed" });
    }
  },
}));

useAuth.subscribe((state, previous) => {
  if (previous.user && !state.user) useNearbyProfessionals.setState({ people: [], status: "idle" });
});
