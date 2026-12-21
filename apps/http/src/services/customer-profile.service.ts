import { prisma } from "@handigo/db";
import { appLogger as logger } from "logger";
import {
  createCustomerProfileSchema,
  updateCustomerProfileSchema,
  type CreateCustomerProfileInput,
  type UpdateCustomerProfileInput,
} from "validations";
import {
  isNotFoundError,
  isUniqueConstraintError,
} from "../utils/errors/prisma";
import { invalidateCachedUser } from "./cache/user-cache.service";
import { getPrimaryAddress, upsertPrimaryAddress } from "./address.helpers";

export class CustomerProfileService {
  static async getCustomerProfile(userId: string) {
    try {
      const customerProfile = await prisma.customerProfile.findUnique({
        where: { userId },
      });

      if (!customerProfile) {
        logger.warn("Customer profile not found", { userId });
        return null;
      }

      const address = await getPrimaryAddress(prisma, userId);
      return { ...customerProfile, address };
    } catch (error) {
      logger.error("Error fetching customer profile", { userId, error });
      throw error;
    }
  }

  static async createCustomerProfile(
    userId: string,
    profileData: CreateCustomerProfileInput,
  ) {
    try {
      const validatedData = createCustomerProfileSchema.parse(profileData);

      const existingProfile = await prisma.customerProfile.findUnique({
        where: { userId },
      });

      if (existingProfile) {
        throw new Error("Customer profile already exists for this user");
      }

      const profile = await prisma.$transaction(async (tx) => {
        const created = await tx.customerProfile.create({
          data: {
            userId,
            phone: validatedData.phone,
          },
        });
        const address = await upsertPrimaryAddress(
          tx,
          userId,
          validatedData.address,
        );

        if (validatedData.location) {
          await tx.$executeRaw`
          UPDATE "CustomerProfile"
          SET location = ST_SetSRID(
            ST_MakePoint(${validatedData.location.longitude}, ${validatedData.location.latitude}),
            4326
          )::geography
          WHERE id = ${created.id}
        `;
        }
        await tx.user.update({
          where: { id: userId },
          data: { hadOnboarded: true },
        });
        return { ...created, address };
      });

      await invalidateCachedUser(userId);
      return profile;
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new Error("Customer profile already exists for this user");
      }
      logger.error("Error creating customer profile", { userId, error });
      throw error;
    }
  }

  static async updateCustomerProfile(
    userId: string,
    profileData: UpdateCustomerProfileInput,
  ) {
    try {
      const validatedData = updateCustomerProfileSchema.parse(profileData);
      const { location, address, ...scalarFields } = validatedData;

      const existingProfile = await prisma.customerProfile.findUnique({
        where: { userId },
      });

      if (!existingProfile) {
        throw new Error("Customer profile not found");
      }

      return prisma.$transaction(async (tx) => {
        const profile = Object.keys(scalarFields).length
          ? await tx.customerProfile.update({
              where: { userId },
              data: scalarFields,
            })
          : existingProfile;
        const primaryAddress = address
          ? await upsertPrimaryAddress(tx, userId, address)
          : await getPrimaryAddress(tx, userId);

        if (location) {
          await tx.$executeRaw`
            UPDATE "CustomerProfile"
            SET location = ST_SetSRID(
              ST_MakePoint(${location.longitude}, ${location.latitude}),
              4326
            )::geography
            WHERE "userId" = ${userId}
          `;
        }

        return { ...profile, address: primaryAddress };
      });
    } catch (error) {
      if (isNotFoundError(error)) {
        throw new Error("Customer profile not found");
      }
      logger.error("Error updating customer profile", { userId, error });
      throw error;
    }
  }

  static async deleteCustomerProfile(userId: string): Promise<void> {
    try {
      const profile = await prisma.customerProfile.findUnique({
        where: { userId },
        select: {
          id: true,
          serviceRequests: {
            where: { status: { in: ["PENDING", "IN_PROGRESS"] } },
            select: { id: true },
            take: 1,
          },
        },
      });

      if (!profile) {
        throw new Error("Customer profile not found");
      }

      // Deleting cascades to ServiceRequest -> Bid/Contract/Rating/Dispute/
      // Conversation. Doing that while a job is still active would silently
      // wipe an in-progress contract, so it's blocked here rather than left
      // to cascade unnoticed.
      if (profile.serviceRequests.length > 0) {
        throw new Error(
          "Cannot delete profile while you have active service requests",
        );
      }

      await prisma.customerProfile.delete({ where: { userId } });
    } catch (error) {
      if (isNotFoundError(error)) {
        throw new Error("Customer profile not found");
      }
      logger.error("Error deleting customer profile", { userId, error });
      throw error;
    }
  }
}
