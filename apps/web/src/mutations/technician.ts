import { api } from "@/lib/api";
import { MutationResult, authHeaders, unwrap, Address } from "./helper";
import { getSession } from "@/lib/session";
import { AuthUser as User } from "./auth";
import type {
  CreateTechnicianProfileInput,
  UpdateTechnicianProfileInput,
} from "../../../../packages/validations/src";

// Assumption: your ServiceCategory Prisma model has at least id + name.
// Adjust field names here if your schema differs - I don't have that
// schema, only the fact that `serviceCategories: true` is a full relation
// include, not a list of raw IDs.
export interface ServiceCategory {
  id: string;
  name: string;
}

export interface TechnicianRating {
  id: string;
  serviceRequestId: string;
  rating: number;
  feedback: string | null;
  customerProfileId: string;
  technicianProfileId: string;
  createdAt: string;
  updatedAt: string;
}

export interface TechnicianProfile {
  id: string;
  userId: string;
  user: User;
  bio: string;
  phone: string | null;
  experienceYears: number;
  serviceRadiusInKm: number;
  availabilityStatus: boolean;
  // Was `serviceIds: string[]` - the service's `include: { serviceCategories: true }`
  // returns full category records, not raw IDs.
  serviceCategories: ServiceCategory[];
  address: Address | null;
  // Was `rating` (singular) - the service includes `ratings` (plural).
  ratings: TechnicianRating[];
  currentLocation: {
    latitude: number;
    longitude: number;
  } | null;
  // Present on every search result now (null when the search had no geo
  // filter) - computed server-side via PostGIS, so don't recompute this
  // client-side.
  distanceMeters: number | null;
  verification: TechnicianVerification | null;
  createdAt: string;
  updatedAt: string;
}

export interface TechnicianVerification {
  id: string;
  technicianId: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  documentUrls: string[];
  rejectionReason: string | null;
  reviewedById: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export const getTechnicianProfile = async (): Promise<
  MutationResult<TechnicianProfile>
> => {
  return unwrap(
    api.get<{ data: TechnicianProfile }>("/technician", {
      headers: authHeaders(),
    }),
  );
};

export const createTechnicianProfile = async (
  profile: CreateTechnicianProfileInput,
): Promise<MutationResult<TechnicianProfile>> => {
  return unwrap(
    api.post<{ data: TechnicianProfile }>("/technician", profile, {
      headers: authHeaders(),
    }),
  );
};

export const updateTechnicianProfile = async (
  profile: UpdateTechnicianProfileInput,
): Promise<MutationResult<TechnicianProfile>> => {
  return unwrap(
    api.put<{ data: TechnicianProfile }>("/technician", profile, {
      headers: authHeaders(),
    }),
  );
};

export const deleteTechnicianProfile = async (): Promise<
  MutationResult<null>
> => {
  return unwrap(
    api.delete<{ data: null }>("/technician", {
      headers: authHeaders(),
    }),
  );
};

export interface SearchTechniciansQuery {
  available: boolean;
  minExperience: number;
  maxExperience: number;
  serviceCategoryId: string;
  latitude: number;
  longitude: number;
  radiusKm: number;
}

export const searchTechnicians = async (
  query: SearchTechniciansQuery,
): Promise<MutationResult<TechnicianProfile[]>> => {
  const params = new URLSearchParams(
    query as unknown as Record<string, string>,
  );
  return unwrap(
    api.get(`/technician/search?${params}`, { headers: authHeaders() }),
  );
};

// Verification

// Field name must be "documents" to match the backend's
// upload.array("documents", 10) - don't set Content-Type manually here,
// the browser needs to generate its own multipart boundary.
export const submitTechnicianVerification = async (
  files: File[],
): Promise<MutationResult<TechnicianVerification>> => {
  const formData = new FormData();
  files.forEach((file) => formData.append("documents", file));

  return unwrap(
    api.post<{ data: TechnicianVerification }>("/technician/verify", formData, {
      headers: {
        Authorization: `Bearer ${getSession()?.accessToken}`,
        "Content-Type": "multipart/form-data",
      },
    }),
  );
};

// ADMIN ONLY
export const reviewTechnicianVerification = async (
  technicianUserId: string,
  action: "approve" | "reject",
  reason?: string,
): Promise<MutationResult<TechnicianVerification>> => {
  return unwrap(
    api.patch<{ data: TechnicianVerification }>(
      `/technician/verify/${technicianUserId}/review`,
      { action, reason },
      { headers: authHeaders() },
    ),
  );
};
