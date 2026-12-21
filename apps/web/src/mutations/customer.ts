import { api } from "@/lib/api";
import {MutationResult,authHeaders, unwrap, Address} from "./helper"
import type {
  CreateCustomerProfileInput,
  UpdateCustomerProfileInput,
} from "validations";

export interface CustomerProfile {
  id: string;
  userId: string;
  address: Address | null;
  phone: string;
  location: {
    latitude: number;
    longitude: number;
  } | null;
  createdAt: string;
  updatedAt: string;
}


export const createCustomerProfile = async (
  profile: CreateCustomerProfileInput,
): Promise<MutationResult<CustomerProfile>> => {
  return unwrap(
    api.post("/customer/", profile, {
      headers: authHeaders(),
    }),
  );
};

export const getCustomerProfile = async (): Promise<
  MutationResult<CustomerProfile>
> => {
  return unwrap(
    api.get("/customer/", {
      headers: authHeaders(),
    }),
  );
};

export const updateCustomerProfile = async (
  profile: UpdateCustomerProfileInput,
): Promise<MutationResult<CustomerProfile>> => {
  return unwrap(
    api.put("/customer/", profile, {
      headers: authHeaders(),
    }),
  );
};

export const deleteCustomerProfile = async (): Promise<
  MutationResult<{ message: string }>
> => {
  return unwrap(
    api.delete("/customer/", {
      headers: authHeaders(),
    }),
  );
};
