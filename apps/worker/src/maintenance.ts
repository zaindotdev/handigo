import { prisma } from "@handigo/db";
import type { EventBus } from "@handigo/events";
import type { DomainEventJob, MaintenanceJobData } from "@handigo/jobs";
import { processDomainEvent } from "./domain";
import { createWorkerConnection } from "./connection";

async function expireBids(eventBus: EventBus): Promise<number> {
  const bids = await prisma.bid.findMany({
    where: { bidStatus: "PENDING", expiresAt: { lte: new Date() } },
    select: {
      id: true,
      technicianId: true,
      serviceRequestId: true,
      technician: { select: { userId: true } },
      serviceRequest: {
        select: {
          customerId: true,
          customer: { select: { userId: true } },
        },
      },
    },
    take: 500,
  });

  for (const bid of bids) {
    const updated = await prisma.bid.updateMany({
      where: { id: bid.id, bidStatus: "PENDING" },
      data: { bidStatus: "REJECTED" },
    });
    if (!updated.count) continue;
    const event: DomainEventJob = {
      event: "bid.rejected",
      payload: {
        bidId: bid.id,
        serviceRequestId: bid.serviceRequestId,
        technicianId: bid.technicianId,
        technicianUserId: bid.technician.userId,
        customerId: bid.serviceRequest.customerId,
        customerUserId: bid.serviceRequest.customer.userId,
      },
    };
    await processDomainEvent(eventBus, event);
  }
  return bids.length;
}

async function expireServiceRequests(eventBus: EventBus): Promise<number> {
  const requests = await prisma.serviceRequest.findMany({
    where: {
      status: "PENDING",
      bidDeadline: { lte: new Date() },
    },
    select: {
      id: true,
      customerId: true,
      customer: { select: { userId: true } },
      bids: {
        where: { bidStatus: "PENDING" },
        select: {
          id: true,
          technicianId: true,
          technician: { select: { userId: true } },
        },
      },
    },
    take: 500,
  });

  let expired = 0;
  for (const request of requests) {
    const updated = await prisma.$transaction(async (tx) => {
      const requestUpdate = await tx.serviceRequest.updateMany({
        where: {
          id: request.id,
          status: "PENDING",
          bidDeadline: { lte: new Date() },
        },
        data: { status: "EXPIRED" },
      });
      if (!requestUpdate.count) return false;

      await tx.bid.updateMany({
        where: {
          serviceRequestId: request.id,
          bidStatus: "PENDING",
        },
        data: { bidStatus: "REJECTED" },
      });
      return true;
    });

    if (!updated) continue;
    expired += 1;

    for (const bid of request.bids) {
      await processDomainEvent(eventBus, {
        event: "bid.rejected",
        payload: {
          bidId: bid.id,
          serviceRequestId: request.id,
          technicianId: bid.technicianId,
          technicianUserId: bid.technician.userId,
          customerId: request.customerId,
          customerUserId: request.customer.userId,
        },
      });
    }
  }
  return expired;
}

async function cleanupTokens(): Promise<number> {
  const now = new Date();
  const [verificationTokens, refreshTokens] = await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { expires: { lt: now } } }),
    prisma.refreshToken.deleteMany({ where: { expiresAt: { lt: now } } }),
  ]);
  return verificationTokens.count + refreshTokens.count;
}

async function processAccountDeletions(): Promise<number> {
  const due = await prisma.accountDeletionRequest.findMany({
    where: { status: "PENDING", scheduledFor: { lte: new Date() } },
    select: { id: true, userId: true },
    take: 100,
  });
  const redis = createWorkerConnection();
  try {
    for (const request of due) {
      await prisma.$transaction([
        prisma.messageAttachment.deleteMany({
          where: { message: { senderId: request.userId } },
        }),
        prisma.message.updateMany({
          where: { senderId: request.userId },
          data: { content: "[Message removed after account deletion]" },
        }),
        prisma.rating.updateMany({
          where: { customerProfile: { userId: request.userId } },
          data: { feedback: null },
        }),
        prisma.address.deleteMany({ where: { userId: request.userId } }),
        prisma.pushToken.deleteMany({ where: { userId: request.userId } }),
        prisma.refreshToken.deleteMany({ where: { userId: request.userId } }),
        prisma.socialAccount.deleteMany({ where: { userId: request.userId } }),
        prisma.verificationToken.deleteMany({
          where: { identifier: { contains: request.userId } },
        }),
        prisma.customerProfile.updateMany({
          where: { userId: request.userId },
          data: { phone: `deleted-${request.userId}` },
        }),
        prisma.technicianProfile.updateMany({
          where: { userId: request.userId },
          data: { phone: null, bio: "Deleted account", availabilityStatus: false },
        }),
        prisma.verification.updateMany({
          where: { technician: { userId: request.userId } },
          data: { documentUrls: [] },
        }),
        prisma.user.update({
          where: { id: request.userId },
          data: {
            firstName: "Deleted",
            lastName: "Account",
            email: `deleted+${request.userId}@deleted.handigo.invalid`,
            avatarUrl: null,
            passwordHash: null,
            emailVerified: false,
            status: "DEACTIVATED",
            hadOnboarded: false,
          },
        }),
        prisma.accountDeletionRequest.update({
          where: { id: request.id },
          data: { status: "COMPLETED", completedAt: new Date() },
        }),
      ]);
      await redis.del(`user:${request.userId}`);
    }
  } finally {
    await redis.quit();
  }
  return due.length;
}

async function cleanupUploads(directory: string): Promise<number> {
  const glob = new Bun.Glob("**/*");
  const cutoff = Date.now() - 24 * 60 * 60 * 1_000;
  let deleted = 0;
  for await (const relativePath of glob.scan({ cwd: directory, onlyFiles: true })) {
    const file = Bun.file(`${directory}/${relativePath}`);
    if (file.lastModified < cutoff) {
      await file.delete().catch(() => undefined);
      deleted += 1;
    }
  }
  return deleted;
}

export async function processMaintenance(
  eventBus: EventBus,
  job: MaintenanceJobData,
): Promise<number> {
  switch (job.type) {
    case "expire-bids": {
      const expiredRequests = await expireServiceRequests(eventBus);
      const expiredBids = await expireBids(eventBus);
      return expiredRequests + expiredBids;
    }
    case "cleanup-tokens":
      return cleanupTokens();
    case "process-account-deletions":
      return processAccountDeletions();
    case "cleanup-uploads":
      return cleanupUploads(job.directory);
  }
}
