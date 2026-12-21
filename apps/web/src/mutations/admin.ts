import { api } from "@/lib/api";
import { authHeaders, type MutationResult, unwrap } from "./helper";
import type { Dispute, DisputeStatus, PaginatedDisputes } from "./dispute";

export interface AdminDashboard {
  users: number;
  activeJobs: number;
  completedJobs: number;
  openDisputes: number;
  pendingVerifications: number;
  customers: number;
  technicians: number;
  suspendedUsers: number;
  recentDisputes: Dispute[];
  recentVerifications: Verification[];
  recentUsers: AdminUser[];
}

export interface AdminUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: "CUSTOMER" | "TECHNICIAN" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
  emailVerified: boolean;
  authProvider: "EMAIL" | "APPLE" | "GOOGLE" | "FACEBOOK" | "GITHUB";
  hadOnboarded: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUserDetail extends AdminUser {
  customerProfile: null | {
    phone: string;
    address: null | {
      street: string;
      city: string;
      state: string;
      zipCode: string;
      country: string;
    };
    _count: { serviceRequests: number; ratings: number };
  };
  technicianProfile: null | {
    phone: string | null;
    bio: string;
    experienceYears: number;
    availabilityStatus: boolean;
    serviceRadiusInKm: number;
    verification: null | {
      status: "PENDING" | "APPROVED" | "REJECTED";
      submittedAt: string;
    };
    serviceCategories: Array<{ id: string; name: string }>;
    _count: { serviceRequests: number; bids: number; ratings: number };
  };
  _count: { messages: number; notifications: number; disputesOpened: number };
}

export interface Verification {
  id: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  documentUrls: string[];
  rejectionReason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  technician: {
    userId: string;
    phone: string | null;
    bio: string;
    experienceYears: number;
    user: { firstName: string; lastName: string; email: string };
  };
}

interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export const getAdminDashboard = () =>
  unwrap<AdminDashboard>(
    api.get("/admin/dashboard", { headers: authHeaders() }),
  );

export const getAdminUsers = (params?: {
  query?: string;
  role?: string;
  status?: string;
  page?: number;
}) =>
  unwrap<Page<AdminUser>>(
    api.get("/admin/users", { params, headers: authHeaders() }),
  );

export const getAdminUser = (id: string) =>
  unwrap<AdminUserDetail>(
    api.get(`/admin/users/${id}`, { headers: authHeaders() }),
  );

export const updateAdminUserStatus = (
  id: string,
  status: AdminUser["status"],
) =>
  unwrap<AdminUser>(
    api.patch(
      `/admin/users/${id}/status`,
      { status },
      { headers: authHeaders() },
    ),
  );

export const getAdminVerifications = (params?: {
  status?: Verification["status"];
  page?: number;
}) =>
  unwrap<Page<Verification>>(
    api.get("/admin/verifications", { params, headers: authHeaders() }),
  );

export const reviewAdminVerification = (
  id: string,
  status: "APPROVED" | "REJECTED",
  reason?: string,
) =>
  unwrap<Verification>(
    api.patch(
      `/admin/verifications/${id}`,
      { status, reason },
      { headers: authHeaders() },
    ),
  );

export const getAdminDisputes = (params?: {
  status?: DisputeStatus;
  page?: number;
}) =>
  unwrap<PaginatedDisputes>(
    api.get("/admin/disputes", { params, headers: authHeaders() }),
  );

export const getAdminDispute = (id: string) =>
  unwrap<Dispute>(api.get(`/admin/disputes/${id}`, { headers: authHeaders() }));

export const startDisputeReview = (
  id: string,
): Promise<MutationResult<Dispute>> =>
  unwrap(
    api.patch(
      `/admin/disputes/${id}/review`,
      { status: "UNDER_REVIEW" },
      { headers: authHeaders() },
    ),
  );

export const resolveAdminDispute = (
  id: string,
  status: "RESOLVED" | "REJECTED" | "CANCELLED",
  resolution: string,
): Promise<MutationResult<Dispute>> =>
  unwrap(
    api.patch(
      `/admin/disputes/${id}/resolve`,
      { status, resolution },
      { headers: authHeaders() },
    ),
  );
