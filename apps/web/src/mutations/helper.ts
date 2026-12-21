import axios from "axios";
import { getAuthHeader } from "@/lib/session";
import { apiErrors } from "../lib/api-errors";

export type MutationResult<T> =
  | { success: true; data: T }
  | { success: false; errors: Record<string, string[] | undefined> };

export async function unwrap<T>(
  request: Promise<{ data: { data: T } }>,
): Promise<MutationResult<T>> {
  try {
    const res = await request;
    return { success: true, data: res.data.data };
  } catch (err) {
    if (axios.isAxiosError(err) && err.response) {
      return { success: false, errors: apiErrors(err.response.data) };
    }

    if (axios.isAxiosError(err) && err.request) {
      return {
        success: false,
        errors: {
          form: ["Network error. Check your connection and try again."],
        },
      };
    }

    return {
      success: false,
      errors: {
        form: [
          err instanceof Error
            ? err.message
            : "Something went wrong. Please try again.",
        ],
      },
    };
  }
}

export const authHeaders = (): Record<string, string> => getAuthHeader() ?? {};

export interface Address {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  createdAt: string;
  updatedAt: string;
}
