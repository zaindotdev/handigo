import { prisma, parseLegacyVerificationAsset, type Prisma } from "@handigo/db";
import { v2 as cloudinary } from "cloudinary";

type Asset =
  | {
      publicId: string;
      resourceType: "image" | "raw";
      type: "upload" | "authenticated";
    }
  | { unresolved: true; url: string };
export type AssetDestroyer = (
  asset: Exclude<Asset, { unresolved: true }>,
) => Promise<void>;

export const destroyAccountAsset: AssetDestroyer = async (asset) => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret)
    throw new Error("Remote erasure configuration missing");
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
  const result = await cloudinary.uploader.destroy(asset.publicId, {
    resource_type: asset.resourceType,
    type: asset.type,
    invalidate: true,
  });
  if (result.result !== "ok" && result.result !== "not found")
    throw new Error("Remote erasure was not confirmed");
};

async function prepareErasure(requestId: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRawUnsafe(
      'SELECT id FROM "AccountDeletionRequest" WHERE id=$1 FOR UPDATE',
      requestId,
    );
    const request = await tx.accountDeletionRequest.findUnique({
      where: { id: requestId },
    });
    if (
      !request ||
      request.status !== "PENDING" ||
      request.scheduledFor > new Date()
    )
      return null;
    const existing = await tx.accountErasureTask.findUnique({
      where: { requestId },
    });
    if (existing) return existing;
    const user = await tx.user.findUniqueOrThrow({
      where: { id: request.userId },
      include: { technicianProfile: { include: { verification: true } } },
    });
    const attachments = await tx.messageAttachment.findMany({
      where: { message: { senderId: user.id } },
      select: { url: true },
    });
    const verification = user.technicianProfile?.verification;
    const assets: Asset[] = [];
    for (const url of [
      user.avatarUrl,
      ...(verification?.documentUrls ?? []),
      ...attachments.map((a) => a.url),
    ]) {
      if (!url) continue;
      try {
        assets.push({
          ...parseLegacyVerificationAsset(
            url,
            process.env.CLOUDINARY_CLOUD_NAME ?? "",
          ),
          type: "upload",
        });
      } catch {
        assets.push({ unresolved: true, url });
      }
    }
    for (const publicId of verification?.documentPublicIds ?? []) {
      if (!publicId.startsWith("handigo/") || publicId.includes(".."))
        assets.push({ unresolved: true, url: publicId });
      else
        assets.push({ publicId, resourceType: "raw", type: "authenticated" });
    }
    const task = await tx.accountErasureTask.create({
      data: {
        requestId,
        userId: user.id,
        assets: assets as unknown as Prisma.InputJsonValue,
      },
    });
    await tx.messageAttachment.deleteMany({
      where: { message: { senderId: user.id } },
    });
    await tx.message.updateMany({
      where: { senderId: user.id },
      data: { content: "[Message removed after account deletion]" },
    });
    await tx.rating.updateMany({
      where: { customerProfile: { userId: user.id } },
      data: { feedback: null },
    });
    await tx.address.deleteMany({ where: { userId: user.id } });
    await tx.pushToken.deleteMany({ where: { userId: user.id } });
    await tx.refreshToken.deleteMany({ where: { userId: user.id } });
    await tx.socialAccount.deleteMany({ where: { userId: user.id } });
    await tx.notification.deleteMany({ where: { userId: user.id } });
    await tx.notificationPreference.deleteMany({ where: { userId: user.id } });
    await tx.verificationToken.deleteMany({
      where: {
        OR: [
          { identifier: { contains: user.id } },
          { identifier: { contains: user.email } },
        ],
      },
    });
    await tx.customerProfile.updateMany({
      where: { userId: user.id },
      data: { phone: "Deleted account" },
    });
    await tx.technicianProfile.updateMany({
      where: { userId: user.id },
      data: { phone: null, bio: "Deleted account", availabilityStatus: false },
    });
    await tx.$executeRawUnsafe(
      'UPDATE "CustomerProfile" SET location=NULL WHERE "userId"=$1',
      user.id,
    );
    await tx.$executeRawUnsafe(
      'UPDATE "TechnicianProfile" SET "currentLocation"=NULL WHERE "userId"=$1',
      user.id,
    );
    await tx.$executeRawUnsafe(
      'UPDATE "ServiceRequest" SET "jobLocation"=NULL WHERE "customerId" IN (SELECT id FROM "CustomerProfile" WHERE "userId"=$1)',
      user.id,
    );
    await tx.verification.updateMany({
      where: { technician: { userId: user.id } },
      data: { documentUrls: [], documentPublicIds: [], rejectionReason: null },
    });
    await tx.user.update({
      where: { id: user.id },
      data: {
        firstName: "Deleted",
        lastName: "Account",
        email: "deleted+" + user.id + "@deleted.handigo.invalid",
        avatarUrl: null,
        passwordHash: null,
        emailVerified: false,
        status: "DEACTIVATED",
        hadOnboarded: false,
      },
    });
    return task;
  });
}

export async function eraseDueAccounts(
  destroy: AssetDestroyer = destroyAccountAsset,
  invalidate: (userId: string) => Promise<unknown>,
) {
  const due = await prisma.accountDeletionRequest.findMany({
    where: { status: "PENDING", scheduledFor: { lte: new Date() } },
    select: { id: true },
    take: 100,
  });
  let completed = 0;
  for (const request of due) {
    const task = await prepareErasure(request.id);
    if (!task) continue;
    // Cache invalidation and remote cleanup retry while the durable task exists.
    await invalidate(task.userId);
    const assets = task.assets as unknown as Asset[];
    try {
      for (const asset of assets) {
        if ("unresolved" in asset)
          throw new Error("An asset requires operator reconciliation");
        await destroy(asset); // Idempotent: a previously removed asset is successful.
      }
    } catch {
      continue; // No provider URL or personal details in logs; task remains for retry.
    }
    completed += await prisma.$transaction(async (tx) => {
      await tx.$queryRawUnsafe(
        'SELECT id FROM "AccountDeletionRequest" WHERE id=$1 FOR UPDATE',
        task.requestId,
      );
      if (
        !(await tx.accountErasureTask.findUnique({
          where: { requestId: task.requestId },
        }))
      )
        return 0;
      await tx.accountDeletionRequest.update({
        where: { id: task.requestId },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
      await tx.erasureAudit.create({
        data: {
          assetCount: assets.length,
          actions: {
            anonymized: true,
            locationsCleared: true,
            credentialsRevoked: true,
            remoteAssetsRemoved: true,
          },
        },
      });
      await tx.accountErasureTask.delete({
        where: { requestId: task.requestId },
      });
      return 1;
    });
  }
  return completed;
}
