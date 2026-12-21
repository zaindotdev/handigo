import { prisma, type Contract } from "@handigo/db";
import type { JobStatusEvent } from "@handigo/events";
import { enqueueDomainEvent } from "@handigo/jobs/client";
import { appLogger as logger } from "logger";

export interface ContractActor {
  id: string;
  role: "CUSTOMER" | "TECHNICIAN" | "ADMIN";
}

const contractInclude = {
  acceptedBid: { select: { id: true, amount: true } },
  serviceRequest: {
    select: {
      id: true,
      title: true,
      status: true,
      customer: { select: { userId: true } },
      technician: { select: { userId: true } },
    },
  },
} as const;

async function publishStatus(
  name:
    "job.completion-requested" | "job.completion-rejected" | "job.completed",
  payload: JobStatusEvent,
) {
  try {
    await enqueueDomainEvent(name, payload);
  } catch (error) {
    logger.error(`Failed to publish ${name}`, { payload, error });
  }
}

export class ContractService {
  public static async ensureForExistingJob(serviceRequestId: string) {
    const existing = await prisma.contract.findUnique({
      where: { serviceRequestId },
      include: contractInclude,
    });
    if (existing) return existing;

    const serviceRequest = await prisma.serviceRequest.findUnique({
      where: { id: serviceRequestId },
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        completedAt: true,
        bids: {
          where: { bidStatus: "ACCEPTED" },
          take: 1,
          select: { id: true, amount: true },
        },
      },
    });
    const acceptedBid = serviceRequest?.bids[0];
    if (
      !serviceRequest ||
      !acceptedBid ||
      (serviceRequest.status !== "IN_PROGRESS" &&
        serviceRequest.status !== "COMPLETED")
    ) {
      return null;
    }

    const completedAt = serviceRequest.completedAt ?? undefined;
    await prisma.contract.upsert({
      where: { serviceRequestId },
      create: {
        serviceRequestId,
        acceptedBidId: acceptedBid.id,
        agreedAmount: acceptedBid.amount,
        terms: `${serviceRequest.title}\n\nScope: ${serviceRequest.description}\n\nAgreed price: PKR ${acceptedBid.amount.toString()}`,
        status: serviceRequest.status === "COMPLETED" ? "COMPLETED" : "ACTIVE",
        completedAt,
        endDate: completedAt,
      },
      update: {},
    });

    return prisma.contract.findUnique({
      where: { serviceRequestId },
      include: contractInclude,
    });
  }

  private static async findContract(serviceRequestId: string) {
    const contract = await this.ensureForExistingJob(serviceRequestId);
    if (!contract) throw new Error("Contract not found");
    return contract;
  }

  private static authorize(
    contract: Awaited<ReturnType<typeof this.findContract>>,
    actor: ContractActor,
  ) {
    const isCustomer = contract.serviceRequest.customer.userId === actor.id;
    const isTechnician =
      contract.serviceRequest.technician?.userId === actor.id;
    if (!isCustomer && !isTechnician && actor.role !== "ADMIN") {
      throw new Error("You do not have permission to access this contract");
    }
  }

  public static async getByServiceRequest(
    serviceRequestId: string,
    actor: ContractActor,
  ) {
    const contract = await this.findContract(serviceRequestId);
    this.authorize(contract, actor);
    return contract;
  }

  public static async requestCompletion(
    serviceRequestId: string,
    technicianUserId: string,
  ) {
    const contract = await this.findContract(serviceRequestId);
    if (contract.serviceRequest.technician?.userId !== technicianUserId) {
      throw new Error("Only the assigned technician can request completion");
    }
    if (contract.status === "COMPLETED") return contract;
    if (contract.serviceRequest.status !== "IN_PROGRESS") {
      throw new Error("Only an in-progress job can be completed");
    }
    if (contract.status === "COMPLETION_REQUESTED") return contract;

    const requestedAt = new Date();
    const updated = await prisma.contract.updateMany({
      where: { id: contract.id, status: "ACTIVE" },
      data: {
        status: "COMPLETION_REQUESTED",
        completionRequestedAt: requestedAt,
      },
    });
    const result = await this.findContract(serviceRequestId);

    if (updated.count > 0) {
      await publishStatus("job.completion-requested", {
        serviceRequestId,
        contractId: contract.id,
        customerUserId: contract.serviceRequest.customer.userId,
        technicianUserId,
        occurredAt: requestedAt.toISOString(),
      });
    }
    return result;
  }

  public static async confirmCompletion(
    serviceRequestId: string,
    customerUserId: string,
  ) {
    const contract = await this.findContract(serviceRequestId);
    if (contract.serviceRequest.customer.userId !== customerUserId) {
      throw new Error("Only the customer can confirm completion");
    }
    if (
      contract.status === "COMPLETED" &&
      contract.serviceRequest.status === "COMPLETED"
    ) {
      return contract;
    }
    if (
      contract.status !== "COMPLETION_REQUESTED" ||
      contract.serviceRequest.status !== "IN_PROGRESS"
    ) {
      throw new Error("The technician must request completion first");
    }

    const completedAt = new Date();
    await prisma.$transaction(async (tx) => {
      const contractUpdate = await tx.contract.updateMany({
        where: { id: contract.id, status: "COMPLETION_REQUESTED" },
        data: { status: "COMPLETED", completedAt, endDate: completedAt },
      });
      const requestUpdate = await tx.serviceRequest.updateMany({
        where: { id: serviceRequestId, status: "IN_PROGRESS" },
        data: { status: "COMPLETED", completedAt },
      });
      if (contractUpdate.count !== 1 || requestUpdate.count !== 1) {
        throw new Error("Job status changed; refresh and try again");
      }
    });

    await publishStatus("job.completed", {
      serviceRequestId,
      contractId: contract.id,
      customerUserId,
      technicianUserId: contract.serviceRequest.technician!.userId,
      occurredAt: completedAt.toISOString(),
    });
    return this.findContract(serviceRequestId);
  }

  public static async rejectCompletion(
    serviceRequestId: string,
    customerUserId: string,
  ) {
    const contract = await this.findContract(serviceRequestId);
    if (contract.serviceRequest.customer.userId !== customerUserId) {
      throw new Error("Only the customer can reject completion");
    }
    if (contract.status === "COMPLETED") {
      throw new Error("A completed job cannot be reopened");
    }
    if (contract.serviceRequest.status !== "IN_PROGRESS") {
      throw new Error("Only an in-progress job can be reopened");
    }
    if (contract.status === "ACTIVE") return contract;

    const rejectedAt = new Date();
    const updated = await prisma.contract.updateMany({
      where: { id: contract.id, status: "COMPLETION_REQUESTED" },
      data: { status: "ACTIVE", completionRequestedAt: null },
    });
    const result = await this.findContract(serviceRequestId);

    if (updated.count > 0) {
      await publishStatus("job.completion-rejected", {
        serviceRequestId,
        contractId: contract.id,
        customerUserId,
        technicianUserId: contract.serviceRequest.technician!.userId,
        occurredAt: rejectedAt.toISOString(),
      });
    }
    return result;
  }

  public static async getContractsForCustomer(
    customerUserId: string
  ): Promise<Contract[]> {
    const contracts = await prisma.contract.findMany({
      where: {
        serviceRequest: {
          customer: {
            userId: customerUserId,
          },
        },
      },
      include: {
        serviceRequest: {
          include: {
            customer: true,
            technician: true,
          },
        },
      },
    });
    return contracts;
  }

  public static async getContractsForTechnician(
    technicianUserId: string
  ): Promise<Contract[]> {
    const contracts = await prisma.contract.findMany({
      where: {
        serviceRequest: {
          technician: {
            userId: technicianUserId,
          },
        },
      },
      include: {
        serviceRequest: {
          include: {
            customer: true,
            technician: true, 
          },
        },
      },
    });
    return contracts;
  }
}
