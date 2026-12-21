import { api } from "@/lib/api";
import { Address, MutationResult, authHeaders, unwrap } from "./helper";

export interface SavedAddress extends Address {
  id: string;
  label: string;
  isPrimary: boolean;
}

export type AddressInput = Pick<
  SavedAddress,
  "label" | "street" | "city" | "state" | "zipCode" | "country"
>;

export const getAddresses = async (): Promise<
  MutationResult<SavedAddress[]>
> =>
  unwrap(api.get("/addresses/", { headers: authHeaders() }));

export const createAddress = async (
  input: AddressInput,
): Promise<MutationResult<SavedAddress>> =>
  unwrap(api.post("/addresses/", input, { headers: authHeaders() }));

export const updateAddress = async (
  id: string,
  input: Partial<AddressInput>,
): Promise<MutationResult<SavedAddress>> =>
  unwrap(api.put(`/addresses/${id}`, input, { headers: authHeaders() }));

export const removeAddress = async (
  id: string,
): Promise<MutationResult<{ message: string }>> =>
  unwrap(api.delete(`/addresses/${id}`, { headers: authHeaders() }));
