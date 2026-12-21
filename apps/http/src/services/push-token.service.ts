import { prisma } from "@handigo/db";
import {
  registerPushTokenSchema,
  unregisterPushTokenSchema,
} from "validations";

export class PushTokenService {
  static register(
    userId: string,
    userRole: "CUSTOMER" | "TECHNICIAN" | "ADMIN",
    input: unknown,
  ) {
    const data = registerPushTokenSchema.parse(input);
    if (userRole === "ADMIN" || data.role !== userRole) {
      throw new Error("Push token role does not match the active account");
    }
    return prisma.pushToken.upsert({
      where: { token: data.token },
      create: { ...data, userId },
      update: {
        userId,
        platform: data.platform,
        deviceId: data.deviceId,
        appVersion: data.appVersion,
        role: data.role,
        isActive: true,
        lastSeenAt: new Date(),
      },
    });
  }

  static async unregister(userId: string, input: unknown) {
    const { token } = unregisterPushTokenSchema.parse(input);
    await prisma.pushToken.updateMany({
      where: { userId, token },
      data: { isActive: false, lastSeenAt: new Date() },
    });
  }
}
