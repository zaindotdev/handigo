import { api } from "@/lib/api";
import { authHeaders, type MutationResult, unwrap } from "./helper";

export type DisputeStatus =
  | "OPEN"
  | "UNDER_REVIEW"
  | "RESOLVED"
  | "REJECTED"
  | "CANCELLED";

export interface Dispute {
  id: string;
  serviceRequestId: string;
  openedById: string;
  reason: string;
  status: DisputeStatus;
  resolution: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  openedBy?: { id: string; firstName: string; lastName: string; role: string };
  resolvedBy?: { id: string; firstName: string; lastName: string } | null;
  serviceRequest?: {
    id: string;
    title: string;
    status: string;
    customer: { user: { id: string; firstName: string; lastName: string; email: string } };
    technician: { user: { id: string; firstName: string; lastName: string; email: string } } | null;
  };
}

export interface PaginatedDisputes {
  items: Dispute[];
  total: number;
  page: number;
  limit: number;
}

export const createDispute = (
  serviceRequestId: string,
  reason: string,
): Promise<MutationResult<Dispute>> =>
  unwrap(api.post("/disputes", { serviceRequestId, reason }, { headers: authHeaders() }));

export const listDisputes = (params?: { status?: DisputeStatus; page?: number; limit?: number }) =>
  unwrap<PaginatedDisputes>(api.get("/disputes", { params, headers: authHeaders() }));

export const cancelDispute = (id: string): Promise<MutationResult<Dispute>> =>
  unwrap(api.patch(`/disputes/${id}/cancel`, {}, { headers: authHeaders() }));
