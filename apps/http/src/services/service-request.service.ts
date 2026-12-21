import { prisma, Prisma, type ServiceRequest } from "@handigo/db";
import { appLogger as logger } from "logger";
import {
  createServiceRequestSchema,
  updateServiceRequestSchema,
  serviceRequestListSchema,
  nearbyServiceRequestSchema,
  type CreateServiceRequestInput,
  type UpdateServiceRequestInput,
} from "validations";
import { isNotFoundError } from "../utils/errors/prisma";
import { enqueueDomainEvent } from "@handigo/jobs/client";
import { ContractService } from "./contract.service";
import {
  cached,
  hashCacheParams,
  roundedCoordinate,
} from "./cache/cache.service";

export interface RequestActor {
  id: string;
  role: "CUSTOMER" | "TECHNICIAN" | "ADMIN";
}

const MUTABLE_STATUS = "PENDING" as const;

// Technician details shown to the customer who owns the request:
// name, avatar and contact number.
const TECHNICIAN_DETAILS_SELECT = {
  id: true,
  userId: true,
  phone: true,
  user: {
    select: {
      firstName: true,
      lastName: true,
      avatarUrl: true,
    },
  },
} satisfies Prisma.TechnicianProfileSelect;

// Bidders on a request: name and avatar only. The phone number stays out of
// bids and is only returned for the technician assigned to the request.
const BID_TECHNICIAN_SELECT = {
  id: true,
  userId: true,
  user: {
    select: {
      firstName: true,
      lastName: true,
      avatarUrl: true,
    },
  },
} satisfies Prisma.TechnicianProfileSelect;

export class ServiceRequestService {
  private static async resolveCustomerProfileId(
    userId: string,
  ): Promise<string> {
    const profile = await prisma.customerProfile.findUnique({
      where: { userId },
      select: {
        id: true, user: {
          select: {
            firstName: true, lastName: true, avatarUrl: true
          }
        }
      },
    });

    if (!profile) {
      throw new Error("Customer profile not found");
    }

    return profile.id;
  }

  public static async resolveTechnicianProfileId(
    userId: string,
  ): Promise<string> {
    const profile = await prisma.technicianProfile.findUnique({
      where: { userId },
      select: {
        id: true, user: {
          select: { firstName: true, lastName: true, avatarUrl: true }
        }
      },
    });

    if (!profile) {
      throw new Error("Technician profile not found");
    }

    return profile.id;
  }

  public static async resolveServiceCategoryId(
    serviceId: string,
  ): Promise<string> {
    const serviceCategory = await prisma.serviceCategory.findUnique({
      where: { id: serviceId },
      select: { id: true },
    });

    if (!serviceCategory) {
      throw new Error("Service category not found");
    }

    return serviceCategory.id;
  }

  public static async createServiceRequest(
    customerProfileId: string,
    data: CreateServiceRequestInput,
  ): Promise<ServiceRequest> {
    try {
      const validatedData = createServiceRequestSchema.parse(data);
      const { jobLocation, ...rest } = validatedData;
      const imageUrls = rest.imageUrls ?? [];

      const serviceRequest = await prisma.serviceRequest.create({
        data: {
          customerId: customerProfileId,
          title: rest.title,
          description: rest.description,
          serviceCategoryId: rest.serviceCategoryId,
          budget: rest.budget,
          urgencyLevel: rest.urgencyLevel,
          bidDeadline: rest.bidDeadline,
          imageUrls,
        },
      });

      await prisma.$executeRaw`
      UPDATE "ServiceRequest"
      SET "jobLocation" = ST_SetSRID(
        ST_MakePoint(${jobLocation.longitude}, ${jobLocation.latitude}),
        4326
      )::geography
      WHERE id = ${serviceRequest.id}
    `;

      await enqueueDomainEvent("service-request.created", {
        serviceRequestId: serviceRequest.id,
        customerId: customerProfileId,
        latitude: jobLocation.latitude,
        longitude: jobLocation.longitude,
        serviceId: rest.serviceCategoryId,
        urgencyLevel: rest.urgencyLevel,
        radiusKm: 10,
      });

      return serviceRequest;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2003"
      ) {
        throw new Error("Invalid service category");
      }
      logger.error("Error creating service request", {
        customerProfileId,
        error: {
          name: error instanceof Error ? error.name : "UnknownError",
          message: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
        },
      });
      throw error;
    }
  }

  public static async getServiceRequestById(
    id: string,
    requester: RequestActor,
  ): Promise<ServiceRequest> {
    try {
      const serviceRequest = await prisma.serviceRequest.findUnique({
        where: { id },
        include: {
          bids: {
            include: { technician: { select: BID_TECHNICIAN_SELECT } },
          },
          contract: true,
          rating: true,
          dispute: true,
          customer: {
            select: {
              userId: true,
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  addresses: {
                    where: { isPrimary: true },
                    take: 1,
                    select: { city: true, state: true },
                  },
                },
              },
            },
          },
          technician: {
            select: TECHNICIAN_DETAILS_SELECT,
          },
          serviceCategory: true,
        },
      });

      if (!serviceRequest) {
        throw new Error("Service request not found");
      }

      const isOwner = serviceRequest.customer.userId === requester.id;
      const isAssignedTechnician =
        serviceRequest.technician?.userId === requester.id;
      let isOpenForBrowsing = false;
      if (
        requester.role === "TECHNICIAN" &&
        serviceRequest.status === "PENDING"
      ) {
        const technician = await prisma.technicianProfile.findUnique({
          where: { userId: requester.id },
          select: {
            id: true,
            serviceCategories: {
              where: { id: serviceRequest.serviceCategoryId },
              select: { id: true },
            },
          },
        });
        isOpenForBrowsing = Boolean(
          technician &&
          (technician.serviceCategories.length > 0 ||
            serviceRequest.bids.some(
              (bid) => bid.technicianId === technician.id,
            )),
        );
      }
      const isAdmin = requester.role === "ADMIN";

      if (!isOwner && !isAssignedTechnician && !isOpenForBrowsing && !isAdmin) {
        throw new Error(
          "You do not have permission to view this service request",
        );
      }

      // Backfill jobs accepted before contract creation was introduced.
      if (
        !serviceRequest.contract &&
        (serviceRequest.status === "IN_PROGRESS" ||
          serviceRequest.status === "COMPLETED")
      ) {
        serviceRequest.contract = await ContractService.ensureForExistingJob(
          serviceRequest.id,
        );
      }
      // The owner and admins see every bid. A technician only sees their own,
      // so bidders can't see each other's details.
      const visibleBids =
        isOwner || isAdmin
          ? serviceRequest.bids
          : serviceRequest.bids.filter(
              (bid) => bid.technician.userId === requester.id,
            );

      const { addresses, ...customerUser } = serviceRequest.customer.user;
      return {
        ...serviceRequest,
        bids: visibleBids,
        customer: {
          ...serviceRequest.customer,
          user: customerUser,
          address: addresses[0] ?? null,
        },
      } as unknown as ServiceRequest;
    } catch (error) {
      logger.error("Error fetching service request", { id, error });
      throw error;
    }
  }

  public static async updateServiceRequest(
    id: string,
    customerProfileId: string,
    data: UpdateServiceRequestInput,
  ): Promise<ServiceRequest> {
    try {
      const validatedData = updateServiceRequestSchema.parse(data);
      const { jobLocation, ...scalarFields } = validatedData;

      const existing = await prisma.serviceRequest.findUnique({
        where: { id },
      });

      if (!existing) {
        throw new Error("Service request not found");
      }

      if (existing.customerId !== customerProfileId) {
        throw new Error(
          "You do not have permission to update this service request",
        );
      }

      if (existing.status !== MUTABLE_STATUS) {
        throw new Error(
          "Service request can only be edited while it is pending",
        );
      }

      let serviceRequest = existing;

      if (Object.keys(scalarFields).length > 0) {
        const updateData = {
          ...scalarFields,
          ...(scalarFields.imageUrls && {
            imageUrls: scalarFields.imageUrls,
          }),
        };
        serviceRequest = await prisma.serviceRequest.update({
          where: { id },
          data: updateData,
        });
      }

      if (jobLocation) {
        await prisma.$executeRaw`
          UPDATE "ServiceRequest"
          SET "jobLocation" = ST_SetSRID(
            ST_MakePoint(${jobLocation.longitude}, ${jobLocation.latitude}),
            4326
          )::geography
          WHERE id = ${id}
        `;
      }

      const bidders = await prisma.bid.findMany({
        where: { serviceRequestId: id },
        select: { technician: { select: { userId: true } } },
      });
      await enqueueDomainEvent("service-request.updated", {
        serviceRequestId: id,
        customerId: customerProfileId,
        recipientUserIds: bidders.map((bid) => bid.technician.userId),
      });

      return serviceRequest;
    } catch (error) {
      if (isNotFoundError(error)) {
        throw new Error("Service request not found");
      }
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2003"
      ) {
        throw new Error("Invalid service category");
      }
      logger.error("Error updating service request", { id, error });
      throw error;
    }
  }

  public static async deleteServiceRequest(
    id: string,
    customerProfileId: string,
  ): Promise<void> {
    try {
      const existing = await prisma.serviceRequest.findUnique({
        where: { id },
        include: {
          bids: {
            select: { technician: { select: { userId: true } } },
          },
        },
      });

      if (!existing) {
        throw new Error("Service request not found");
      }

      if (existing.customerId !== customerProfileId) {
        throw new Error(
          "You do not have permission to delete this service request",
        );
      }

      if (existing.status !== MUTABLE_STATUS) {
        throw new Error(
          "Service request can only be deleted while it is pending",
        );
      }

      await prisma.serviceRequest.delete({ where: { id } });
      await enqueueDomainEvent("service-request.deleted", {
        serviceRequestId: id,
        customerId: customerProfileId,
        recipientUserIds: existing.bids.map((bid) => bid.technician.userId),
      });
    } catch (error) {
      if (isNotFoundError(error)) {
        throw new Error("Service request not found");
      }
      logger.error("Error deleting service request", { id, error });
      throw error;
    }
  }

  public static async listServiceRequests(
    requester: RequestActor,
    query: typeof serviceRequestListSchema._output,
  ): Promise<{
    data: ServiceRequest[];
    total: number;
    page: number;
    limit: number;
  }> {
    try {
      const { page, limit, status, serviceCategoryId, urgencyLevel } = query;
      const skip = (page - 1) * limit;

      const where: Prisma.ServiceRequestWhereInput = {};

      if (requester.role === "CUSTOMER") {
        where.customerId = await this.resolveCustomerProfileId(requester.id);
        if (status) where.status = status;
      } else if (requester.role === "TECHNICIAN") {
        const technicianId = await this.resolveTechnicianProfileId(
          requester.id,
        );
        where.OR = [{ technicianId }, { bids: { some: { technicianId } } }];
        if (status) where.status = status;
      } else if (status) {
        where.status = status;
      }

      if (serviceCategoryId) where.serviceCategoryId = serviceCategoryId;
      if (urgencyLevel) where.urgencyLevel = urgencyLevel;

      const [data, total] = await Promise.all([
        prisma.serviceRequest.findMany({
          where,
          skip,
          take: limit,
          orderBy: { requestedAt: "desc" },
          include: {
            serviceCategory: true,
            contract: true,
            // Customers also get the assigned technician's name, avatar and
            // contact number (null while the request is still unassigned).
            ...(requester.role === "CUSTOMER" && {
              technician: { select: TECHNICIAN_DETAILS_SELECT },
              // Bidders with their name and avatar, newest first.
              bids: {
                orderBy: { createdAt: "desc" as const },
                include: { technician: { select: BID_TECHNICIAN_SELECT } },
              },
            }),
            ...(requester.role === "TECHNICIAN" && {
              bids: {
                where: {
                  technician: { userId: requester.id },
                },
              },
            }),
          },
        }),
        prisma.serviceRequest.count({ where }),
      ]);

      return { data, total, page, limit };
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
      logger.error("Error listing service requests", { requester, error });
      throw error;
    }
  }

  // Raw SQL is required here: jobLocation is an Unsupported PostGIS column,
  // so ST_DWithin/ST_Distance can't be expressed through Prisma's query builder.
  public static async listNearbyServiceRequests(
    userId: string,
    query: typeof nearbyServiceRequestSchema._output,
  ): Promise<Array<ServiceRequest & { distanceMeters: number }>> {
    const keyQuery = {
      ...query,
      latitude: roundedCoordinate(query.latitude, 3),
      longitude: roundedCoordinate(query.longitude, 3),
    };
    return cached(
      `sr:nearby:technician:${roundedCoordinate(query.latitude, 3)}:${roundedCoordinate(query.longitude, 3)}:${query.radiusKm}:${hashCacheParams({ userId, ...keyQuery })}`,
      30,
      () => this.listNearbyServiceRequestsUncached(userId, query),
    );
  }

  private static async listNearbyServiceRequestsUncached(
    userId: string,
    query: typeof nearbyServiceRequestSchema._output,
  ): Promise<Array<ServiceRequest & { distanceMeters: number }>> {
    try {
      const {
        latitude,
        longitude,
        radiusKm,
        page,
        limit,
        serviceCategoryId,
        urgencyLevel,
      } = query;
      const radiusMeters = radiusKm * 1000;
      const skip = (page - 1) * limit;
      const technician = await prisma.technicianProfile.findUnique({
        where: { userId },
        select: { serviceCategories: { select: { id: true } } },
      });
      const allowedCategoryIds =
        technician?.serviceCategories.map(({ id }) => id) ?? [];
      if (allowedCategoryIds.length === 0) return [];
      if (
        serviceCategoryId &&
        !allowedCategoryIds.includes(serviceCategoryId)
      ) {
        return [];
      }

      const results = await prisma.$queryRaw<
        Array<ServiceRequest & { distancemeters: number }>
      >`
        SELECT
          sr.id, sr."customerId", sr."technicianId", sr."serviceCategoryId",
          sr.title, sr.description, sr.budget, sr."urgencyLevel", sr.status,
          sr."requestedAt", sr."completedAt", sr."createdAt", sr."updatedAt",
          ST_Distance(
            sr."jobLocation",
            ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography
          ) AS distancemeters
        FROM "ServiceRequest" sr
        WHERE sr.status = 'PENDING'
          AND sr."serviceCategoryId" IN (${Prisma.join(allowedCategoryIds)})
          AND ST_DWithin(
            sr."jobLocation",
            ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography,
            ${radiusMeters}
          )
          ${serviceCategoryId ? Prisma.sql`AND sr."serviceCategoryId" = ${serviceCategoryId}` : Prisma.empty}
          ${urgencyLevel ? Prisma.sql`AND sr."urgencyLevel" = ${urgencyLevel}::"UrgencyLevel"` : Prisma.empty}
        ORDER BY distancemeters ASC
        LIMIT ${limit} OFFSET ${skip}
      `;

      return results.map((r) => ({
        ...r,
        distanceMeters: Number(r.distancemeters),
      }));
    } catch (error) {
      logger.error("Error listing nearby service requests", { query, error });
      throw error;
    }
  }
}