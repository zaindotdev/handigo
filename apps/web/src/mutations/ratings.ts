import axios from "axios";
import { api } from "@/lib/api";
import { MutationResult, authHeaders, unwrap } from "./helper";

export interface Rating {
  id: string;
  serviceRequestId: string;
  rating: number;
  feedback: string | null;
  customerProfileId: string;
  technicianProfileId: string;
  createdAt: string;
  updatedAt: string;
  serviceRequest: {
    id: string;
    title: string;
    status: string;
    completedAt: string | null;
  };
  customerProfile: {
    user: {
      id: string;
      firstName: string;
      lastName: string;
      avatarUrl: string | null;
    };
  };
  technicianProfile: {
    user: {
      id: string;
      firstName: string;
      lastName: string;
      avatarUrl: string | null;
    };
  };
}

export interface CreateRatingInput {
  serviceRequestId: string;
  revieweeId: string;
  rating: number;
  feedback?: string;
}

export const createRating = async (
  input: CreateRatingInput,
): Promise<MutationResult<Rating>> => {
  return unwrap(
    api.post("/ratings", input, {
      headers: authHeaders(),
    }),
  );
};

// A 404 means "not rated yet", so it resolves to null instead of an error.
export const getRatingForRequest = async (
  serviceRequestId: string,
): Promise<MutationResult<Rating | null>> => {
  try {
    const res = await api.get(`/ratings/service-requests/${serviceRequestId}`, {
      headers: authHeaders(),
    });
    return { success: true, data: res.data.data as Rating };
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.status === 404) {
      return { success: true, data: null };
    }
    return unwrap<Rating | null>(Promise.reject(err));
  }
};