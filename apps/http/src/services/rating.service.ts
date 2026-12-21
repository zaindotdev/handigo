import { prisma } from "@handigo/db";
import { enqueueNotification } from "@handigo/jobs/client";
import { createRatingSchema, type CreateRatingInput } from "validations";
import { AppError } from "../utils/error-handler";
import { isUniqueConstraintError } from "../utils/errors/prisma";

export type RatingActor = {
  id: string;
  role: "CUSTOMER" | "TECHNICIAN" | "ADMIN";
};

const ratingInclude = {
  serviceRequest: {
    select: { id: true, title: true, status: true, completedAt: true },
  },
  customerProfile: {
    select: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          avatarUrl: true,
        },
      },
    },
  },
  technicianProfile: {
    select: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          avatarUrl: true,
        },
      },
    },
  },
} as const;

export class RatingService {
  static async create(customerUserId: string, input: CreateRatingInput) {
    const data = createRatingSchema.parse(input);
    const request = await prisma.serviceRequest.findUnique({
      where: { id: data.serviceRequestId },
      select: {
        id: true,
        title: true,
        status: true,
        completedAt: true,
        rating: { select: { id: true } },
        contract: { select: { status: true, completedAt: true } },
        customer: { select: { id: true, userId: true } },
        technician: { select: { id: true, userId: true } },
      },
    });

    if (!request) throw new AppError("Service request not found", 404);
    if (request.customer.userId !== customerUserId) {
      throw new AppError(
        "Only the customer who posted this job can rate it",
        403,
      );
    }
    if (!request.technician) {
      throw new AppError("This job has no assigned professional", 409);
    }
    if (request.technician.userId !== data.revieweeId) {
      throw new AppError(
        "The selected professional was not assigned to this job",
        400,
      );
    }
    if (
      request.status !== "COMPLETED" ||
      request.contract?.status !== "COMPLETED" ||
      !request.completedAt ||
      !request.contract.completedAt
    ) {
      throw new AppError(
        "A rating can only be submitted after job completion",
        409,
      );
    }
    if (request.rating) {
      throw new AppError("This job has already been rated", 409);
    }

    try {
      const rating = await prisma.rating.create({
        data: {
          serviceRequestId: request.id,
          customerProfileId: request.customer.id,
          technicianProfileId: request.technician.id,
          rating: data.rating,
          feedback: data.feedback || null,
        },
        include: ratingInclude,
      });

      await Promise.allSettled([
        enqueueNotification({
          kind: "direct",
          userId: request.technician.userId,
          type: "RATING_NEW",
          title: "New rating received",
          body: "A customer left a rating on your profile.",
          data: {
            role: "TECHNICIAN",
            jobId: request.id,
            url: "/(technician)/(tabs)/profile",
          },
          channelId: "handigo-updates",
          priority: "default",
          ttl: 7 * 24 * 60 * 60,
          deduplicationKey: `rating-created-${rating.id}-${request.technician.userId}`,
        }),
      ]);

      return rating;
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new AppError("This job has already been rated", 409);
      }
      throw error;
    }
  }

  static async getByServiceRequest(
    serviceRequestId: string,
    actor: RatingActor,
  ) {
    const rating = await prisma.rating.findUnique({
      where: { serviceRequestId },
      include: ratingInclude,
    });
    if (!rating) throw new AppError("Rating not found", 404);

    const participantIds = [
      rating.customerProfile.user.id,
      rating.technicianProfile.user.id,
    ];
    if (actor.role !== "ADMIN" && !participantIds.includes(actor.id)) {
      throw new AppError(
        "You do not have permission to access this rating",
        403,
      );
    }

    return rating;
  }
}
