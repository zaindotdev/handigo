import { api } from "@/lib/api";
import { MutationResult, authHeaders, unwrap } from "./helper";
import type { ServiceRequest } from "./service-request";

export type BidStatus = "PENDING" | "ACCEPTED" | "REJECTED";

// Server-side limits from the bid schemas
export const BID_LIMITS = {
  amountMax: 99_999_999,
  messageMax: 2000,
  expiresMinHours: 1,
  expiresMaxHours: 72,
  expiresDefaultHours: 24,
} as const;

// Included on GET /bids
export interface BidTechnician {
  userId: string;
  availabilityStatus: boolean;
  user: { firstName: string; lastName: string };
  ratings: { rating: number }[];
  serviceCategories: { id: string; name: string }[];
}

export interface Bid {
  id: string;
  technicianId: string;
  serviceRequestId: string;
  // Prisma Decimal: may arrive as a number or a string like "15000.00"
  amount: number | string;
  message: string | null;
  bidStatus: BidStatus;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  // Only present on list responses
  technician?: BidTechnician;
}

// GET /bids/:id also includes the full service request
export interface BidWithRequest extends Bid {
  serviceRequest: ServiceRequest;
}

export interface CreateBidInput {
  amount: number;
  message?: string;
  /** 1 to 72, the server defaults to 24 */
  expiresInHours?: number;
}

// The server rejects an empty update, so at least one field is required
export type UpdateBidInput =
  | { amount: number; message?: string }
  | { amount?: number; message: string };

export interface BidListFilters {
  serviceRequestId?: string;
  status?: BidStatus;
}

export const isBidExpired = (bid: Pick<Bid, "expiresAt">) =>
  new Date(bid.expiresAt).getTime() <= Date.now();

// GET /bids  (customers see bids on their requests, technicians see their own)
export const listBids = (
  filters: BidListFilters = {},
): Promise<MutationResult<Bid[]>> =>
  unwrap(
    api.get("/bids", {
      headers: authHeaders(),
      params: filters,
    }),
  );

// GET /bids/:id
export const getBid = (id: string): Promise<MutationResult<BidWithRequest>> =>
  unwrap(api.get(`/bids/${id}`, { headers: authHeaders() }));

// POST /bids/:serviceRequestId  (technician)
export const placeBid = (
  serviceRequestId: string,
  data: CreateBidInput,
): Promise<MutationResult<Bid>> =>
  unwrap(
    api.post(`/bids/${serviceRequestId}`, data, { headers: authHeaders() }),
  );

// PUT /bids/:bidId  (technician, only while PENDING and not expired)
export const updateBid = (
  bidId: string,
  data: UpdateBidInput,
): Promise<MutationResult<Bid>> =>
  unwrap(api.put(`/bids/${bidId}`, data, { headers: authHeaders() }));

// POST /bids/:bidId/accept  (customer)
export const acceptBid = (bidId: string): Promise<MutationResult<Bid>> =>
  unwrap(api.post(`/bids/${bidId}/accept`, {}, { headers: authHeaders() }));

// POST /bids/:bidId/reject  (customer)
export const rejectBid = (bidId: string): Promise<MutationResult<Bid>> =>
  unwrap(api.post(`/bids/${bidId}/reject`, {}, { headers: authHeaders() }));

// DELETE /bids/:bidId  (technician, only while PENDING)
export const deleteBid = (bidId: string): Promise<MutationResult<null>> =>
  unwrap(api.delete(`/bids/${bidId}`, { headers: authHeaders() }));