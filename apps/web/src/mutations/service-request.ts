import { api } from "@/lib/api";
import { type MutationResult, authHeaders, unwrap } from "./helper";
import type { Bid } from "./bid";
import type { Contract } from "./contract";
import type { Dispute } from "./dispute";

export type ServiceRequestStatus =
  | "PENDING"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "EXPIRED";

export type UrgencyLevel = "LOW" | "MEDIUM" | "HIGH";

// Server-side limits from the validation schemas and the upload middleware
export const SERVICE_REQUEST_LIMITS = {
  titleMin: 5,
  titleMax: 150,
  descriptionMin: 10,
  descriptionMax: 5000,
  budgetMax: 99_999_999,
  maxImages: 5,
  maxImageBytes: 10 * 1024 * 1024,
  imageTypes: ["image/jpeg", "image/png", "image/webp"],
  nearbyRadiusDefaultKm: 25,
  nearbyRadiusMaxKm: 500,
  pageLimitMax: 100,
} as const;

/* Returns a message for the first problem found, or null if the files are fine. */
export function validateServiceRequestImages(files: File[]): string | null {
  const { maxImages, maxImageBytes, imageTypes } = SERVICE_REQUEST_LIMITS;

  if (files.length > maxImages) {
    return `You can attach up to ${maxImages} photos.`;
  }
  for (const file of files) {
    if (!(imageTypes as readonly string[]).includes(file.type)) {
      return `${file.name} must be a JPEG, PNG or WebP image.`;
    }
    if (file.size > maxImageBytes) {
      return `${file.name} is larger than ${maxImageBytes / 1024 / 1024} MB.`;
    }
  }
  return null;
}

interface RequestUser {
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
}

// What the detail endpoint returns for the customer and the assigned pro
export interface ServiceRequestCustomer {
  userId: string;
  user: RequestUser & {
    address?: { city: string; state: string } | null;
  };
}

export interface ServiceRequestTechnician {
  id: string;
  userId: string;
  phone: string | null;
  user: RequestUser;
}

export interface ServiceRequest {
  id: string;
  customerId: string;
  technicianId: string | null;
  serviceCategoryId: string;
  title: string;
  description: string;
  // Prisma Decimal: may arrive as a number or a string like "15000.00"
  budget: number | string;
  urgencyLevel: UrgencyLevel;
  status: ServiceRequestStatus;
  bidDeadline: string;
  // Missing on some list responses, getServiceRequests normalizes it to []
  bids: Bid[];
  customer: ServiceRequestCustomer;
  technician: ServiceRequestTechnician | null;
  contract: Contract | null;
  dispute: Dispute | null;
  rating?: unknown;
  serviceCategory?: { id: string; name: string; description: string };
  imageUrls: string[];
  jobLocation: {
    type: "Point";
    coordinates: [number, number]; // [longitude, latitude]
  } | null;
  requestedAt: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface JobLocationInput {
  latitude: number;
  longitude: number;
}

export interface ServiceRequestListParams {
  page?: number;
  limit?: number;
  status?: ServiceRequestStatus;
  serviceCategoryId?: string;
  urgencyLevel?: UrgencyLevel;
}

export interface ServiceRequestListResult {
  data: ServiceRequest[];
  total: number;
  page: number;
  limit: number;
}

export interface NearbyServiceRequestParams {
  latitude: number;
  longitude: number;
  /** Server default is 25, maximum 500 */
  radiusKm?: number;
  page?: number;
  limit?: number;
  serviceCategoryId?: string;
  urgencyLevel?: UrgencyLevel;
}

// The nearby query is raw PostGIS. It returns the basic request fields and the
// distance, not the relations (bids, customer, contract) or the photos.
export type NearbyServiceRequest = Pick<
  ServiceRequest,
  | "id"
  | "customerId"
  | "technicianId"
  | "serviceCategoryId"
  | "title"
  | "description"
  | "budget"
  | "urgencyLevel"
  | "status"
  | "requestedAt"
  | "bidDeadline"
  | "completedAt"
  | "createdAt"
  | "updatedAt"
> & { distanceMeters: number };

export interface CreateServiceRequestInput {
  /** 5 to 150 characters */
  title: string;
  /** 10 to 5,000 characters */
  description: string;
  serviceCategoryId: string;
  /** Positive, at most 99,999,999 */
  budget: number;
  urgencyLevel: UrgencyLevel;
  /** Must be in the future */
  bidDeadline: string;
  jobLocation: JobLocationInput;
  /** Photos to upload: up to 5, 10 MB each, JPEG, PNG or WebP */
  images?: File[];
  /** @deprecated Use `images`. These are files, not URLs. */
  imageUrls?: File[];
}

type UpdateFields = {
  title: string;
  description: string;
  serviceCategoryId: string;
  budget: number;
  urgencyLevel: UrgencyLevel;
  bidDeadline: string;
  jobLocation: JobLocationInput;
  /** Already hosted image URLs. Updates take URLs, not files. */
  imageUrls: string[];
};

// The server rejects an empty update, so at least one field is required
export type UpdateServiceRequestInput = {
  [K in keyof UpdateFields]: Pick<UpdateFields, K> &
    Partial<Omit<UpdateFields, K>>;
}[keyof UpdateFields];

// POST /service-requests/  (customer, multipart so photos can be uploaded)
export const createServiceRequest = async (
  input: CreateServiceRequestInput,
): Promise<MutationResult<ServiceRequest>> => {
  const body = new FormData();
  body.append("title", input.title);
  body.append("description", input.description);
  body.append("serviceCategoryId", input.serviceCategoryId);
  body.append("budget", String(input.budget));
  body.append("urgencyLevel", input.urgencyLevel);
  body.append("bidDeadline", input.bidDeadline);
  body.append("jobLocation", JSON.stringify(input.jobLocation));
  for (const image of input.images ?? input.imageUrls ?? []) {
    body.append("images", image, image.name);
  }

  return unwrap(
    api.post("/service-requests/", body, {
      headers: {
        ...authHeaders(),
        "Content-Type": "multipart/form-data",
      },
    }),
  );
};

// GET /service-requests/
// Scoped by role: customers see their own, technicians see jobs assigned to
// them or that they bid on, admins see everything.
export const getServiceRequests = async (
  params?: ServiceRequestListParams,
): Promise<MutationResult<ServiceRequestListResult>> => {
  const result = await unwrap<ServiceRequestListResult>(
    api.get("/service-requests/", {
      headers: authHeaders(),
      params,
    }),
  );

  if (!result.success) return result;

  // Some list responses leave out bids
  return {
    ...result,
    data: {
      ...result.data,
      data: result.data.data.map((request) => ({
        ...request,
        bids: request.bids ?? [],
      })),
    },
  };
};

// GET /service-requests/:id
export const getServiceRequest = async (
  id: string,
): Promise<MutationResult<ServiceRequest>> => {
  return unwrap(
    api.get(`/service-requests/${id}`, {
      headers: authHeaders(),
    }),
  );
};

// PUT /service-requests/:id  (customer, only while PENDING)
export const updateServiceRequest = async (
  id: string,
  input: UpdateServiceRequestInput,
): Promise<MutationResult<ServiceRequest>> => {
  return unwrap(
    api.put(`/service-requests/${id}`, input, {
      headers: authHeaders(),
    }),
  );
};

// DELETE /service-requests/:id  (customer, only while PENDING)
export const deleteServiceRequest = async (
  id: string,
): Promise<MutationResult<{ message: string }>> => {
  return unwrap(
    api.delete(`/service-requests/${id}`, {
      headers: authHeaders(),
    }),
  );
};

// GET /service-requests/nearby  (technician)
// PENDING jobs in the technician's categories, inside the radius.
// The server caches this for about 30 seconds.
export const getNearbyServiceRequests = async (
  params: NearbyServiceRequestParams,
): Promise<MutationResult<NearbyServiceRequest[]>> => {
  return unwrap(
    api.get("/service-requests/nearby", {
      headers: authHeaders(),
      params,
    }),
  );
};