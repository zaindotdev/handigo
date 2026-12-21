import { prisma } from "@handigo/db";
import { enqueueNotification } from "@handigo/jobs/client";
import { AppError } from "../utils/error-handler";

export type DisputeActor = {
  id: string;
  role: "CUSTOMER" | "TECHNICIAN" | "ADMIN";
};

const disputeInclude = {
  openedBy: {
    select: { id: true, firstName: true, lastName: true, role: true },
  },
  resolvedBy: {
    select: { id: true, firstName: true, lastName: true },
  },
  serviceRequest: {
    select: {
      id: true,
      title: true,
      status: true,
      customer: {
        select: {
          user: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
      },
      technician: {
        select: {
          user: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
      },
    },
  },
} as const;

function participantIds(dispute: {
  serviceRequest: {
    customer: { user: { id: string } };
    technician: { user: { id: string } } | null;
  };
}) {
  return [
    dispute.serviceRequest.customer.user.id,
    dispute.serviceRequest.technician?.user.id,
  ].filter((id): id is string => Boolean(id));
}

function assertAccess(
  dispute: Awaited<ReturnType<typeof DisputeService.getRaw>>,
  actor: DisputeActor,
) {
  if (actor.role === "ADMIN") return;
  if (!participantIds(dispute).includes(actor.id)) {
    throw new AppError("You do not have permission to access this dispute", 403);
  }
}

async function notifyUsers(
  userIds: string[],
  message: string,
  key: string,
) {
  await Promise.allSettled(
    userIds.map((userId) =>
      enqueueNotification({
        kind: "direct",
        userId,
        type: "JOB_DISPUTE_UPDATED",
        title: "Dispute updated",
        body: message,
        data: { url: "/notifications" },
        channelId: "jobs",
        priority: "high",
        ttl: 7 * 24 * 60 * 60,
        deduplicationKey: `${key}-${userId}`,
      }),
    ),
  );
}

export class DisputeService {
  static async getRaw(id: string) {
    const dispute = await prisma.dispute.findUnique({
      where: { id },
      include: disputeInclude,
    });
    if (!dispute) throw new AppError("Dispute not found", 404);
    return dispute;
  }

  static async create(
    actor: DisputeActor,
    input: { serviceRequestId: string; reason: string },
  ) {
    const request = await prisma.serviceRequest.findUnique({
      where: { id: input.serviceRequestId },
      select: {
        id: true,
        title: true,
        status: true,
        completedAt: true,
        dispute: { select: { id: true } },
        customer: { select: { userId: true } },
        technician: { select: { userId: true } },
      },
    });
    if (!request) throw new AppError("Service request not found", 404);

    const participants = [request.customer.userId, request.technician?.userId];
    if (!participants.includes(actor.id)) {
      throw new AppError("Only job participants can open a dispute", 403);
    }
    if (!request.technician || !["IN_PROGRESS", "COMPLETED"].includes(request.status)) {
      throw new AppError("A dispute can only be opened for an active or completed job", 409);
    }
    if (request.completedAt) {
      const deadline = new Date(request.completedAt);
      deadline.setDate(deadline.getDate() + 7);
      if (deadline < new Date()) {
        throw new AppError("The seven-day dispute window has closed", 409);
      }
    }
    if (request.dispute) throw new AppError("A dispute already exists for this job", 409);

    const dispute = await prisma.dispute.create({
      data: {
        serviceRequestId: request.id,
        openedById: actor.id,
        reason: input.reason,
      },
      include: disputeInclude,
    });

    const admins = await prisma.user.findMany({
      where: { role: "ADMIN", status: "ACTIVE" },
      select: { id: true },
    });
    await notifyUsers(
      admins.map(({ id }) => id),
      `A dispute was opened for “${request.title}”.`,
      `dispute-opened-${dispute.id}`,
    );
    return dispute;
  }

  static async listForActor(
    actor: DisputeActor,
    input: { page: number; limit: number; status?: "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "REJECTED" | "CANCELLED" },
  ) {
    const skip = (input.page - 1) * input.limit;
    const where = {
      ...(input.status ? { status: input.status } : {}),
      ...(actor.role === "ADMIN"
        ? {}
        : {
            serviceRequest: {
              OR: [
                { customer: { userId: actor.id } },
                { technician: { userId: actor.id } },
              ],
            },
          }),
    };
    const [items, total] = await prisma.$transaction([
      prisma.dispute.findMany({
        where,
        include: disputeInclude,
        orderBy: { createdAt: "desc" },
        skip,
        take: input.limit,
      }),
      prisma.dispute.count({ where }),
    ]);
    return { items, total, page: input.page, limit: input.limit };
  }

  static async get(id: string, actor: DisputeActor) {
    const dispute = await this.getRaw(id);
    assertAccess(dispute, actor);
    return dispute;
  }

  static async cancel(id: string, actor: DisputeActor) {
    const dispute = await this.getRaw(id);
    assertAccess(dispute, actor);
    if (dispute.openedById !== actor.id) {
      throw new AppError("Only the person who opened the dispute can cancel it", 403);
    }
    if (dispute.status !== "OPEN") {
      throw new AppError("Only an open dispute can be cancelled", 409);
    }
    return prisma.dispute.update({
      where: { id },
      data: { status: "CANCELLED" },
      include: disputeInclude,
    });
  }

  static async review(id: string, adminId: string) {
    const dispute = await this.getRaw(id);
    if (dispute.status === "UNDER_REVIEW") return dispute;
    if (dispute.status !== "OPEN") {
      throw new AppError("Only an open dispute can be reviewed", 409);
    }
    const updated = await prisma.dispute.update({
      where: { id },
      data: { status: "UNDER_REVIEW", resolvedById: adminId },
      include: disputeInclude,
    });
    await notifyUsers(
      participantIds(updated),
      `The dispute for “${updated.serviceRequest.title}” is under review.`,
      `dispute-review-${updated.id}`,
    );
    return updated;
  }

  static async resolve(
    id: string,
    adminId: string,
    input: { status: "RESOLVED" | "REJECTED" | "CANCELLED"; resolution: string },
  ) {
    const dispute = await this.getRaw(id);
    if (["RESOLVED", "REJECTED", "CANCELLED"].includes(dispute.status)) {
      throw new AppError("This dispute already has a final decision", 409);
    }
    const updated = await prisma.dispute.update({
      where: { id },
      data: {
        status: input.status,
        resolution: input.resolution,
        resolvedById: adminId,
        resolvedAt: new Date(),
      },
      include: disputeInclude,
    });
    await notifyUsers(
      participantIds(updated),
      `The dispute for “${updated.serviceRequest.title}” has been ${input.status.toLowerCase()}.`,
      `dispute-final-${updated.id}-${input.status}`,
    );
    return updated;
  }
}
