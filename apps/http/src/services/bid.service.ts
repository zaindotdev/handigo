import { prisma, Prisma, type Bid } from "@handigo/db";
import { createBidSchema, updateBidSchema } from "validations";
import { enqueueDomainEvent } from "@handigo/jobs/client";
import { appLogger as logger } from "logger";
import { isUniqueConstraintError } from "../utils/errors/prisma";
import {
  resolveCustomerProfileId,
  resolveTechnicianProfileId,
  getCustomerUserId,
  getTechnicianUserId,
} from "./profile-resolver";
import { requireApprovedTechnician } from "./technician-approval";

export interface BidActor {
  id: string;
  role: "CUSTOMER" | "TECHNICIAN" | "ADMIN";
}

export class BidService {
  public static async createBid(
    userId: string,
    serviceRequestId: string,
    data: unknown,
  ): Promise<Bid> {
    try {
      const parsedData = createBidSchema.parse(data);
      const technicianId = (await requireApprovedTechnician(userId)).id;

      const serviceRequest = await prisma.serviceRequest.findUnique({
        where: { id: serviceRequestId },
        select: {
          customerId: true,
          serviceCategoryId: true,
          status: true,
          bidDeadline: true,
        },
      });
      if (!serviceRequest) {
        throw new Error("Service request not found.");
      }
      if (
        serviceRequest.status !== "PENDING" ||
        serviceRequest.bidDeadline <= new Date()
      ) {
        throw new Error("This service request is no longer accepting bids.");
      }

      const categoryMatch = await prisma.technicianProfile.count({
        where: {
          id: technicianId,
          serviceCategories: { some: { id: serviceRequest.serviceCategoryId } },
        },
      });
      if (!categoryMatch) {
        throw new Error("This request is outside your service categories.");
      }

      const existingBid = await prisma.bid.findFirst({
        where: { technicianId, serviceRequestId },
      });
      if (existingBid) {
        throw new Error(
          "You have already placed a bid for this service request.",
        );
      }

      const bid = await prisma.bid.create({
        data: {
          technicianId,
          serviceRequestId,
          amount: parsedData.amount,
          message: parsedData.message,
          expiresAt: new Date(
            Date.now() + parsedData.expiresInHours * 60 * 60 * 1000,
          ),
        },
      });

      const customerUserId = await getCustomerUserId(serviceRequest.customerId);

      await enqueueDomainEvent("bid.created", {
        bidId: bid.id,
        serviceRequestId,
        technicianId,
        customerId: serviceRequest.customerId,
        technicianUserId: userId,
        customerUserId,
      });

      return bid;
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        logger.error("Unique constraint violation while creating bid", {
          error,
        });
        throw new Error(
          "You have already placed a bid for this service request.",
        );
      }
      logger.error("Error creating bid:", error);
      throw error;
    }
  }

  public static async updateBid(
    bidId: string,
    userId: string,
    data: unknown,
  ): Promise<Bid> {
    try {
      const parsedData = updateBidSchema.parse(data);
      const technicianId = await resolveTechnicianProfileId(userId);

      const existing = await prisma.bid.findUnique({
        where: { id: bidId },
        select: {
          serviceRequestId: true,
          bidStatus: true,
          expiresAt: true,
          serviceRequest: { select: { customerId: true } },
        },
      });
      if (!existing) {
        throw new Error("Bid not found.");
      }
      if (
        existing.bidStatus !== "PENDING" ||
        existing.expiresAt <= new Date()
      ) {
        throw new Error("Only a current pending bid can be updated.");
      }

      const result = await prisma.bid.updateMany({
        where: { id: bidId, technicianId },
        data: { amount: parsedData.amount, message: parsedData.message },
      });
      if (result.count === 0) {
        throw new Error(
          "Bid not found or you do not have permission to update it.",
        );
      }

      const customerUserId = await getCustomerUserId(
        existing.serviceRequest.customerId,
      );

      await enqueueDomainEvent("bid.updated", {
        bidId,
        technicianId,
        serviceRequestId: existing.serviceRequestId,
        customerId: existing.serviceRequest.customerId,
        technicianUserId: userId,
        customerUserId,
      });

      return await prisma.bid.findUniqueOrThrow({ where: { id: bidId } });
    } catch (error) {
      logger.error("Error updating bid:", error);
      throw error;
    }
  }

  public static async acceptBid(bidId: string, userId: string): Promise<Bid> {
    try {
      const customerId = await resolveCustomerProfileId(userId);

      const bid = await prisma.bid.findUnique({
        where: { id: bidId },
        include: { serviceRequest: true },
      });
      if (!bid) {
        throw new Error("Bid not found.");
      }
      if (bid.serviceRequest.customerId !== customerId) {
        throw new Error("You do not have permission to accept this bid.");
      }
      if (bid.bidStatus !== "PENDING") {
        throw new Error("This bid is no longer pending.");
      }
      if (
        bid.expiresAt <= new Date() ||
        bid.serviceRequest.bidDeadline <= new Date()
      ) {
        throw new Error("This bid has expired.");
      }

      const otherPendingBids = await prisma.bid.findMany({
        where: {
          serviceRequestId: bid.serviceRequestId,
          id: { not: bidId },
          bidStatus: "PENDING",
        },
        select: { id: true, technicianId: true },
      });

      const winningTechnicianUserId = await getTechnicianUserId(
        bid.technicianId,
      );

      const updatedBid = await prisma.$transaction(async (tx) => {
        const claimedRequest = await tx.serviceRequest.updateMany({
          where: {
            id: bid.serviceRequestId,
            customerId,
            status: "PENDING",
            technicianId: null,
          },
          data: {
            technicianId: bid.technicianId,
            status: "IN_PROGRESS",
          },
        });
        if (claimedRequest.count !== 1) {
          throw new Error("This service request is no longer available.");
        }

        const claimedBid = await tx.bid.updateMany({
          where: { id: bidId, bidStatus: "PENDING" },
          data: { bidStatus: "ACCEPTED" },
        });
        if (claimedBid.count !== 1) {
          throw new Error("This bid is no longer pending.");
        }

        await tx.bid.updateMany({
          where: { id: { in: otherPendingBids.map((other) => other.id) } },
          data: { bidStatus: "REJECTED" },
        });

        await tx.contract.create({
          data: {
            serviceRequestId: bid.serviceRequestId,
            acceptedBidId: bid.id,
            agreedAmount: bid.amount,
            terms: `${bid.serviceRequest.title}\n\nScope: ${bid.serviceRequest.description}\n\nAgreed price: PKR ${bid.amount.toString()}`,
          },
        });

        await tx.conversation.upsert({
          where: { serviceRequestId: bid.serviceRequestId },
          create: {
            serviceRequestId: bid.serviceRequestId,
            participants: {
              create: [{ userId }, { userId: winningTechnicianUserId }],
            },
          },
          update: {},
        });

        return tx.bid.findUniqueOrThrow({ where: { id: bidId } });
      });

      try {
        await enqueueDomainEvent("bid.accepted", {
          bidId,
          serviceRequestId: bid.serviceRequestId,
          technicianId: bid.technicianId,
          customerId,
          technicianUserId: winningTechnicianUserId,
          customerUserId: userId,
        });
      } catch (error) {
        logger.error("Accepted bid committed but realtime publish failed", {
          bidId,
          error,
        });
      }

      for (const rejected of otherPendingBids) {
        const rejectedTechnicianUserId = await getTechnicianUserId(
          rejected.technicianId,
        );
        try {
          await enqueueDomainEvent("bid.rejected", {
            bidId: rejected.id,
            serviceRequestId: bid.serviceRequestId,
            technicianId: rejected.technicianId,
            customerId,
            technicianUserId: rejectedTechnicianUserId,
            customerUserId: userId,
          });
        } catch (error) {
          logger.error("Rejected bid committed but realtime publish failed", {
            bidId: rejected.id,
            error,
          });
        }
      }

      return updatedBid;
    } catch (error) {
      logger.error("Error accepting bid:", error);
      throw error;
    }
  }

  public static async markBidAsRejected(
    bidId: string,
    userId: string,
  ): Promise<Bid> {
    try {
      const customerId = await resolveCustomerProfileId(userId);

      const bid = await prisma.bid.findUnique({
        where: { id: bidId },
        include: { serviceRequest: true },
      });
      if (!bid) {
        throw new Error("Bid not found.");
      }
      if (bid.serviceRequest.customerId !== customerId) {
        throw new Error("You do not have permission to reject this bid.");
      }
      if (bid.bidStatus !== "PENDING") {
        throw new Error("This bid is no longer pending.");
      }

      const updatedBid = await prisma.bid.update({
        where: { id: bidId },
        data: { bidStatus: "REJECTED" },
      });

      const technicianUserId = await getTechnicianUserId(bid.technicianId);

      await enqueueDomainEvent("bid.rejected", {
        bidId,
        serviceRequestId: bid.serviceRequestId,
        technicianId: bid.technicianId,
        customerId,
        technicianUserId,
        customerUserId: userId,
      });

      return updatedBid;
    } catch (error) {
      logger.error("Error rejecting bid:", error);
      throw error;
    }
  }

  public static async deleteBid(bidId: string, userId: string): Promise<void> {
    try {
      const technicianId = await resolveTechnicianProfileId(userId);
      const bid = await prisma.bid.findUnique({
        where: { id: bidId },
        include: { serviceRequest: { select: { customerId: true } } },
      });

      if (!bid) {
        throw new Error("Bid not found.");
      }
      if (bid.technicianId !== technicianId) {
        throw new Error("You do not have permission to delete this bid.");
      }
      if (bid.bidStatus !== "PENDING") {
        throw new Error("Only pending bids can be deleted.");
      }

      await prisma.bid.delete({ where: { id: bidId } });

      const customerUserId = await getCustomerUserId(
        bid.serviceRequest.customerId,
      );

      await enqueueDomainEvent("bid.deleted", {
        bidId,
        serviceRequestId: bid.serviceRequestId,
        technicianId,
        customerId: bid.serviceRequest.customerId,
        technicianUserId: userId,
        customerUserId,
      });
    } catch (error) {
      logger.error("Error deleting bid:", error);
      throw error;
    }
  }

  public static async getBidById(
    bidId: string,
    actor: BidActor,
  ): Promise<Bid | null> {
    try {
      const bid = await prisma.bid.findUnique({
        where: { id: bidId },
        include: { serviceRequest: true },
      });
      if (!bid) return null;

      if (actor.role === "CUSTOMER") {
        const customerId = await resolveCustomerProfileId(actor.id);
        if (bid.serviceRequest.customerId !== customerId) {
          throw new Error("You do not have permission to view this bid.");
        }
      } else if (actor.role === "TECHNICIAN") {
        const technicianId = await resolveTechnicianProfileId(actor.id);
        if (bid.technicianId !== technicianId) {
          throw new Error("You do not have permission to view this bid.");
        }
      }

      return bid;
    } catch (error) {
      logger.error(`Error fetching bid with id ${bidId}`, { error });
      throw error;
    }
  }

  public static async listBids(
    actor: BidActor,
    filters: Partial<{
      serviceRequestId: string;
      status: "PENDING" | "ACCEPTED" | "REJECTED";
    }> = {},
  ): Promise<Bid[]> {
    try {
      const whereClause: Prisma.BidWhereInput = {};

      if (actor.role === "CUSTOMER") {
        const customerId = await resolveCustomerProfileId(actor.id);
        whereClause.serviceRequest = { customerId };
      } else if (actor.role === "TECHNICIAN") {
        const technicianId = await resolveTechnicianProfileId(actor.id);
        whereClause.technicianId = technicianId;
      }

      if (filters.serviceRequestId) {
        whereClause.serviceRequestId = filters.serviceRequestId;
      }
      if (filters.status) {
        whereClause.bidStatus = filters.status;
      }

      return await prisma.bid.findMany({
        where: whereClause,
        include: {
          technician: {
            select: {
              userId: true,
              availabilityStatus: true,
              user: {
                select: { firstName: true, lastName: true },
              },
              ratings: { select: { rating: true } },
              serviceCategories: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });
    } catch (error) {
      logger.error("Error listing bids:", error);
      throw error;
    }
  }
}
