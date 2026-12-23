// src/store/customer-profile.ts
import { api, type Envelope } from "@/lib/api";
import { useAuth } from "@/store/auth";
import axios from "axios";
import { create } from "zustand";

export type Address = {
  id: string;
  label: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
};

export type CustomerProfile = {
  id: string;
  userId: string;
  phone: string;
  address: Address | null;
};

type Status = "idle" | "loading" | "ready" | "missing" | "error";

type CustomerProfileState = {
  profile: CustomerProfile | null;
  status: Status;
  fetch: () => Promise<void>;
  reset: () => void;
};

export const useCustomerProfile = create<CustomerProfileState>()((set, get) => ({
  profile: null,
  status: "idle",

  fetch: async () => {
    if (get().status === "loading") return;
    set({ status: "loading" });
    try {
      const { data } = await api.get<Envelope<CustomerProfile>>("/customer");
      set({ profile: data.data, status: "ready" });
    } catch (error) {
      // 404 means the customer hasn't created a profile yet
      const missing = axios.isAxiosError(error) && error.response?.status === 404;
      set({ profile: null, status: missing ? "missing" : "error" });
    }
  },

  reset: () => set({ profile: null, status: "idle" }),
}));

// Never show one account's profile to the next one.
useAuth.subscribe((state, previous) => {
  if (previous.user && !state.user) useCustomerProfile.getState().reset();
});
