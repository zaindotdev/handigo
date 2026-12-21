import { api } from "@/lib/api";
import { authHeaders, type MutationResult, unwrap } from "./helper";

export type ContractStatus = "ACTIVE" | "COMPLETION_REQUESTED" | "COMPLETED";

export interface Contract {
  id: string;
  serviceRequestId: string;
  acceptedBidId: string | null;
  terms: string;
  // Prisma Decimal: may arrive as a number or a string like "15000.00"
  agreedAmount: number | string | null;
  status: ContractStatus;
  startDate: string;
  endDate: string | null;
  completionRequestedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  // Included by the contract endpoints, not always present when the contract
  // is embedded in a service request
  acceptedBid?: { id: string; amount: number | string };
  serviceRequest?: {
    id: string;
    title: string;
    budget?: number | string;
    status: "PENDING" | "ACCEPTED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
    customer: { userId: string };
    technician: { userId: string } | null;
  };
}

/*
 * Every contract route takes the SERVICE REQUEST id, not the contract id.
 */

// GET /contracts/:serviceRequestId
// Customer, technician and admin. The server creates the contract if the job
// is IN_PROGRESS or COMPLETED and has an accepted bid but no contract yet.
export const getContract = (
  serviceRequestId: string,
): Promise<MutationResult<Contract>> =>
  unwrap(
    api.get(`/contracts/${serviceRequestId}`, { headers: authHeaders() }),
  );

const contractAction = (
  serviceRequestId: string,
  action: "request-completion" | "confirm-completion" | "reject-completion",
): Promise<MutationResult<Contract>> =>
  unwrap(
    api.post(
      `/contracts/${serviceRequestId}/${action}`,
      {},
      {
        headers: authHeaders(),
      },
    ),
  );

// POST /contracts/:serviceRequestId/request-completion
// Technician. ACTIVE -> COMPLETION_REQUESTED, the job stays IN_PROGRESS.
export const requestJobCompletion = (serviceRequestId: string) =>
  contractAction(serviceRequestId, "request-completion");

// POST /contracts/:serviceRequestId/confirm-completion
// Customer. COMPLETION_REQUESTED -> COMPLETED, the job becomes COMPLETED.
export const confirmJobCompletion = (serviceRequestId: string) =>
  contractAction(serviceRequestId, "confirm-completion");

// POST /contracts/:serviceRequestId/reject-completion
// Customer. COMPLETION_REQUESTED -> ACTIVE, the job stays IN_PROGRESS.
export const rejectJobCompletion = (serviceRequestId: string) =>
  contractAction(serviceRequestId, "reject-completion");

// GET /contracts/customer
// The server identifies the customer from the auth token.
export const getContractsForCustomer = (): Promise<
  MutationResult<Contract[]>
> => unwrap(api.get(`/contracts/customer`, { headers: authHeaders() }));

// GET /contracts/technicians
// The server identifies the technician from the auth token.
export const getContractsForTechnician = (): Promise<
  MutationResult<Contract[]>
> => unwrap(api.get(`/contracts/technicians`, { headers: authHeaders() }));

export interface TechnicianEarnings {
  totalEarnings: number;
  totalJobs: number;
}

const toAmount = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

// Sums the agreed price of every COMPLETED contract. Falls back to the
// request budget when a contract has no agreed amount.
export const getTechnicianEarnings = async (): Promise<TechnicianEarnings> => {
  const result = await getContractsForTechnician();
  if (!result.success) throw new Error("Could not load earnings");

  const completed = result.data.filter((c) => c.status === "COMPLETED");
  const totalEarnings = completed.reduce(
    (sum, c) => sum + toAmount(c.agreedAmount ?? c.serviceRequest?.budget),
    0,
  );

  return { totalEarnings, totalJobs: completed.length };
};