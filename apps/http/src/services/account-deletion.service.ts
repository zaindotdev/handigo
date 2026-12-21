import { prisma } from "@handigo/db";
import { requestAccountDeletionSchema } from "validations";
import { AppError } from "../utils/error-handler";

const DELETION_GRACE_PERIOD_DAYS = 30;

export class AccountDeletionService {
  static get(userId: string) {
    return prisma.accountDeletionRequest.findUnique({ where: { userId } });
  }

  static async request(userId: string, input: unknown) {
    requestAccountDeletionSchema.parse(input);
    const requestedAt = new Date();
    const scheduledFor = new Date(
      requestedAt.getTime() + DELETION_GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1_000,
    );

    const [request] = await prisma.$transaction([
      prisma.accountDeletionRequest.upsert({
        where: { userId },
        create: { userId, requestedAt, scheduledFor },
        update: {
          status: "PENDING",
          requestedAt,
          scheduledFor,
          cancelledAt: null,
          completedAt: null,
        },
      }),
      prisma.refreshToken.deleteMany({ where: { userId } }),
    ]);

    return request;
  }

  static async cancel(userId: string) {
    const request = await prisma.accountDeletionRequest.findUnique({
      where: { userId },
      select: { status: true },
    });
    if (!request) throw new AppError("No account deletion request exists", 404);
    if (request.status !== "PENDING") {
      throw new AppError("Only a pending deletion request can be cancelled", 409);
    }
    return prisma.accountDeletionRequest.update({
      where: { userId },
      data: { status: "CANCELLED", cancelledAt: new Date() },
    });
  }
}
