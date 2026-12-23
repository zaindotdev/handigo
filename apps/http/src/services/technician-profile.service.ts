import {
  createTechnicianProfileSchema,
  updateTechnicianProfileSchema,
  type CreateTechnicianProfileInput,
  type UpdateTechnicianProfileInput,
  submitVerificationSchema,
  reviewVerificationSchema,
} from "validations";
import { prisma, Prisma } from "@handigo/db";
import { appLogger as logger } from "logger";
import { enqueueEmail, enqueueNotification } from "@handigo/jobs/client";
import { isNotFoundError, isUniqueConstraintError } from "../utils/errors/prisma";
import { invalidateCachedUser } from "./cache/user-cache.service";
import { getPrimaryAddress, upsertPrimaryAddress } from "./address.helpers";
import { cached, hashCacheParams, roundedCoordinate } from "./cache/cache.service";

export interface TechnicianSearchFilters {
  available?: boolean;
  minExperience?: number;
  maxExperience?: number;
  serviceCategoryId?: string;
  // when latitude/longitude/radiusKm are all present, results are filtered
  // by distance and include a distanceMeters field, sorted nearest-first
  latitude?: number;
  longitude?: number;
  radiusKm?: number;
}

// Single source of truth for what a technician profile includes. Every
// method below should use this so a technician looks the same whether it
// came from search, a single fetch, or a create/update - previously the
// geo-filtered search branch pulled in user/serviceCategories/ratings while
// the plain branch and getTechnicianProfile only pulled address, so the
// frontend would get a materially different shape depending on which query
// path ran. The primary address is attached separately because addresses are
// owned by User rather than TechnicianProfile.
// The technician's own profile. Never include passwordHash or document links.
const TECHNICIAN_PROFILE_INCLUDE = {
  user: { select: { id: true, firstName: true, lastName: true, email: true, avatarUrl: true } },
  serviceCategories: true,
  ratings: true,
  verification: { select: { status: true, rejectionReason: true } },
} satisfies Prisma.TechnicianProfileInclude;

// What any signed-in customer may see. Allowlist: new columns stay private.
const TECHNICIAN_PUBLIC_SELECT = {
  id: true,
  userId: true,
  bio: true,
  experienceYears: true,
  serviceRadiusInKm: true,
  availabilityStatus: true,
  phone: true,
  user: { select: { firstName: true, lastName: true, avatarUrl: true } },
  serviceCategories: { select: { id: true, name: true } },
  ratings: { select: { rating: true } },
  verification: { select: { status: true } },
} satisfies Prisma.TechnicianProfileSelect;

// City only: customers must never receive a professional's street address.
async function attachCities<T extends { userId: string }>(profiles: T[]) {
  const addresses = await prisma.address.findMany({
    where: { userId: { in: profiles.map(({ userId }) => userId) }, isPrimary: true },
    select: { userId: true, city: true },
  });
  const cities = new Map(addresses.map(({ userId, city }) => [userId, city]));
  return profiles.map((profile) => ({
    ...profile,
    address: { city: cities.get(profile.userId) ?? null },
  }));
}

async function attachPrimaryAddresses<T extends { userId: string }>(profiles: T[]) {
  const addresses = await prisma.address.findMany({
    where: {
      userId: { in: profiles.map(({ userId }) => userId) },
      isPrimary: true,
    },
  });
  const byUserId = new Map(addresses.map((address) => [address.userId, address]));
  return profiles.map((profile) => ({
    ...profile,
    address: byUserId.get(profile.userId) ?? null,
  }));
}

export class TechnicianProfileService {
  public static async getTechnicianProfile(userId: string) {
    try {
      const technicianProfile = await prisma.technicianProfile.findUnique({
        where: { userId },
        include: TECHNICIAN_PROFILE_INCLUDE,
      });

      if (!technicianProfile) {
        throw new Error("Technician profile not found");
      }

      const address = await getPrimaryAddress(prisma, userId);
      return { ...technicianProfile, address };
    } catch (error) {
      logger.error("Error fetching technician profile", { userId, error });
      throw error;
    }
  }

  public static async createTechnicianProfile(
    userId: string,
    profileData: CreateTechnicianProfileInput,
  ) {
    try {
      const data = createTechnicianProfileSchema.parse(profileData);

      const profile = await prisma.$transaction(async (tx) => {
        const existingProfile = await tx.technicianProfile.findUnique({
          where: { userId },
        });
        if (existingProfile) {
          throw new Error("Technician profile already exists for this user");
        }

        const profile = await tx.technicianProfile.create({
          data: {
            bio: data.bio,
            userId,
            experienceYears: data.experienceYears,
            serviceRadiusInKm: data.serviceRadiusInKm,
            availabilityStatus: data.availabilityStatus,
            phone: data.phone!,
            serviceCategories: {
              connect: data.serviceIds.map((id) => ({ id })),
            },
          },
          include: TECHNICIAN_PROFILE_INCLUDE,
        });
        const address = await upsertPrimaryAddress(tx, userId, data.address);

        if (data.currentLocation) {
          await tx.$executeRaw`
          UPDATE "TechnicianProfile"
          SET "currentLocation" = ST_SetSRID(
            ST_MakePoint(${data.currentLocation.longitude}, ${data.currentLocation.latitude}),
            4326
          )::geography
          WHERE "userId" = ${userId}
        `;
        }

        return { ...profile, address };
      });
      await invalidateCachedUser(userId);
      return profile;
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new Error("Technician profile already exists for this user");
      }
      logger.error("Error creating technician profile", { userId, error });
      throw error;
    }
  }

  public static async updateTechnicianProfile(
    userId: string,
    profileData: UpdateTechnicianProfileInput,
  ) {
    try {
      const data = updateTechnicianProfileSchema.parse(profileData);
      const { currentLocation, address, serviceIds, ...scalarFields } = data;

      return await prisma.$transaction(async (tx) => {
        const existingProfile = await tx.technicianProfile.findUnique({
          where: { userId },
        });
        if (!existingProfile) {
          throw new Error("Technician profile not found");
        }

        const updatedProfile = await tx.technicianProfile.update({
          where: { userId },
          data: {
            ...scalarFields,
            serviceCategories: serviceIds ? { set: serviceIds.map((id) => ({ id })) } : undefined,
          },
          include: TECHNICIAN_PROFILE_INCLUDE,
        });
        const primaryAddress = address
          ? await upsertPrimaryAddress(tx, userId, address)
          : await getPrimaryAddress(tx, userId);

        if (currentLocation) {
          await tx.$executeRaw`
          UPDATE "TechnicianProfile"
          SET "currentLocation" = ST_SetSRID(
            ST_MakePoint(${currentLocation.longitude}, ${currentLocation.latitude}),
            4326
          )::geography
          WHERE "userId" = ${userId}
        `;
        }

        return { ...updatedProfile, address: primaryAddress };
      });
    } catch (error) {
      if (isNotFoundError(error)) {
        throw new Error("Technician profile not found");
      }
      logger.error("Error updating technician profile", { userId, error });
      throw error;
    }
  }

  public static async deleteTechnicianProfile(userId: string) {
    try {
      await prisma.$transaction(async (tx) => {
        const profile = await tx.technicianProfile.findUnique({
          where: { userId },
          select: { id: true },
        });
        if (!profile) {
          throw new Error("Technician profile not found");
        }

        const [acceptedBids, activeContracts] = await Promise.all([
          tx.bid.count({
            where: {
              technicianId: profile.id,
              bidStatus: "ACCEPTED",
            },
          }),
          tx.contract.count({
            where: {
              status: { in: ["ACTIVE", "COMPLETION_REQUESTED"] },
              serviceRequest: { technicianId: profile.id },
            },
          }),
        ]);
        if (acceptedBids > 0 || activeContracts > 0) {
          throw new Error("Cannot delete profile with accepted bids or active jobs");
        }

        await tx.bid.deleteMany({
          where: {
            technicianId: profile.id,
            bidStatus: { in: ["PENDING", "REJECTED"] },
          },
        });
        await tx.technicianProfile.delete({ where: { id: profile.id } });
      });
    } catch (error) {
      if (isNotFoundError(error)) {
        throw new Error("Technician profile not found");
      }
      logger.error("Error deleting technician profile", { userId, error });
      throw error;
    }
  }

  // Consolidates every prior single-purpose "getBy..." method into one
  // combinable search - filters are ANDed together, all optional.
  //
  // Both branches now return TECHNICIAN_PROFILE_INCLUDE and a
  // distanceMeters field (null when there's no geo filter), so callers get
  // one consistent shape regardless of which filters were supplied.
  public static async searchTechnicianProfiles(filters: TechnicianSearchFilters) {
    const keyFilters = {
      ...filters,
      latitude: filters.latitude === undefined ? undefined : roundedCoordinate(filters.latitude, 3),
      longitude:
        filters.longitude === undefined ? undefined : roundedCoordinate(filters.longitude, 3),
    };
    return cached(`tech:search:v3:${hashCacheParams(keyFilters)}`, 45, () =>
      this.searchTechnicianProfilesUncached(filters),
    );
  }

  private static async searchTechnicianProfilesUncached(filters: TechnicianSearchFilters) {
    try {
      const {
        available,
        minExperience,
        maxExperience,
        serviceCategoryId,
        latitude,
        longitude,
        radiusKm,
      } = filters;

      const hasValidGeoFilter =
        latitude !== undefined &&
        longitude !== undefined &&
        radiusKm !== undefined &&
        Number.isFinite(latitude) &&
        Number.isFinite(longitude) &&
        Number.isFinite(radiusKm) &&
        radiusKm > 0;

      // Geo filtering needs raw SQL (currentLocation is an Unsupported PostGIS
      // column), so it takes a different path than the plain Prisma filters.
      if (hasValidGeoFilter) {
        const radiusMeters = radiusKm * 1000;

        const results = await prisma.$queryRaw<Array<{ id: string; distancemeters: number }>>`
          SELECT tp.id,
            ST_Distance(
              tp."currentLocation",
              ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography
            ) AS distancemeters
          FROM "TechnicianProfile" tp
          WHERE tp."currentLocation" IS NOT NULL
            AND ST_DWithin(
              tp."currentLocation",
              ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography,
              ${radiusMeters}
            )
            ${available !== undefined ? Prisma.sql`AND tp."availabilityStatus" = ${available}` : Prisma.empty}
            ${minExperience !== undefined ? Prisma.sql`AND tp."experienceYears" >= ${minExperience}` : Prisma.empty}
            ${maxExperience !== undefined ? Prisma.sql`AND tp."experienceYears" <= ${maxExperience}` : Prisma.empty}
          ORDER BY distancemeters ASC
        `;

        if (results.length === 0) return [];

        const ids = results.map((r) => r.id);
        const distanceById = new Map(results.map((r) => [r.id, Number(r.distancemeters)]));

        const profiles = await prisma.technicianProfile.findMany({
          where: {
            id: { in: ids },
            user: { status: "ACTIVE" },
            ...(serviceCategoryId && {
              serviceCategories: { some: { id: serviceCategoryId } },
            }),
          },
          select: TECHNICIAN_PUBLIC_SELECT,
        });

        // preserve nearest-first order - findMany with `in` doesn't guarantee it
        return (await attachCities(profiles))
          .map((p) => ({
            ...p,
            distanceMeters: distanceById.get(p.id) ?? null,
          }))
          .sort((a, b) => (a.distanceMeters ?? 0) - (b.distanceMeters ?? 0));
      }

      // No geo filter - plain Prisma query covers everything else.
      const where: Prisma.TechnicianProfileWhereInput = {};
      where.user = { status: "ACTIVE" };
      if (available !== undefined) where.availabilityStatus = available;
      if (minExperience !== undefined || maxExperience !== undefined) {
        where.experienceYears = {
          ...(minExperience !== undefined && { gte: minExperience }),
          ...(maxExperience !== undefined && { lte: maxExperience }),
        };
      }
      if (serviceCategoryId) {
        where.serviceCategories = { some: { id: serviceCategoryId } };
      }

      const profiles = await prisma.technicianProfile.findMany({
        where,
        select: TECHNICIAN_PUBLIC_SELECT,
      });

      // Same shape as the geo branch, just without a real distance.
      return (await attachCities(profiles)).map((p) => ({
        ...p,
        distanceMeters: null as number | null,
      }));
    } catch (error) {
      logger.error("Error searching technician profiles", { filters, error });
      throw error;
    }
  }

  public static async getPublicProfile(id: string) {
    const profile = await prisma.technicianProfile.findFirst({
      where: { id, user: { status: "ACTIVE" } },
      select: TECHNICIAN_PUBLIC_SELECT,
    });
    if (!profile) throw new Error("Technician profile not found");

    const where = { technicianId: id, status: "COMPLETED" as const };
    const [[withCity], completedJobs, jobs] = await Promise.all([
      attachCities([profile]),
      prisma.serviceRequest.count({ where }),
      prisma.serviceRequest.findMany({
        where,
        orderBy: { completedAt: { sort: "desc", nulls: "last" } },
        take: 10,
        // no imageUrls, location or budget: those belong to the customer
        select: {
          id: true,
          title: true,
          completedAt: true,
          serviceCategory: { select: { name: true } },
          rating: {
            select: {
              rating: true,
              feedback: true,
              customerProfile: { select: { user: { select: { firstName: true } } } },
            },
          },
        },
      }),
    ]);

    return {
      ...withCity!,
      completedJobs,
      recentWork: jobs.map(({ serviceCategory, rating, ...job }) => ({
        ...job,
        category: serviceCategory.name,
        review: rating && {
          rating: rating.rating,
          feedback: rating.feedback,
          customerName: rating.customerProfile.user.firstName,
        },
      })),
    };
  }

  // Verification
  public static async submitVerification(userId: string, documentUrls: string[]) {
    try {
      const data = submitVerificationSchema.parse({ documentUrls });

      const technicianProfile = await prisma.technicianProfile.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!technicianProfile) {
        throw new Error("Technician profile not found");
      }

      const [result] = await prisma.$transaction([
        prisma.verification.upsert({
          where: { technicianId: technicianProfile.id },
          create: {
            technicianId: technicianProfile.id,
            documentUrls: data.documentUrls,
            status: "PENDING",
          },
          update: {
            documentUrls: data.documentUrls,
            status: "PENDING",
            rejectionReason: null,
            reviewedAt: null,
            reviewedById: null,
            submittedAt: new Date(),
          },
        }),
        prisma.user.update({
          where: { id: userId },
          data: { hadOnboarded: true },
        }),
      ]);
      await invalidateCachedUser(userId);
      return result;
    } catch (error) {
      if (isNotFoundError(error)) {
        throw new Error("Technician profile not found");
      }
      logger.error("Error submitting verification", { userId, error });
      throw error;
    }
  }

  // ADMIN ONLY
  public static async reviewVerification(
    userId: string,
    reviewedById: string,
    status: "APPROVED" | "REJECTED",
    rejectionReason?: string,
  ) {
    try {
      const data = reviewVerificationSchema.parse({ status, rejectionReason });

      const result = await prisma.$transaction(async (tx) => {
        const technicianProfile = await tx.technicianProfile.findUnique({
          where: { userId },
          select: {
            id: true,
            user: { select: { email: true, firstName: true } },
          },
        });
        if (!technicianProfile) {
          throw new Error("Technician profile not found");
        }

        const verification = await tx.verification.update({
          where: { technicianId: technicianProfile.id },
          data: {
            status: data.status,
            rejectionReason: data.status === "REJECTED" ? data.rejectionReason : null,
            reviewedById,
            reviewedAt: new Date(),
          },
        });
        return { verification, user: technicianProfile.user };
      });

      const deliveryResults = await Promise.allSettled([
        enqueueNotification({
          kind: "direct",
          userId,
          type: data.status === "APPROVED" ? "VERIFICATION_APPROVED" : "VERIFICATION_REJECTED",
          title:
            data.status === "APPROVED" ? "Verification approved" : "Verification needs attention",
          body:
            data.status === "APPROVED"
              ? "You can now receive and bid on matching jobs."
              : "Open Handigo to review and update your documents.",
          data: {
            role: "TECHNICIAN",
            url: "/(technician)/(tabs)/profile",
          },
          channelId: "verification",
          priority: "high",
          ttl: 7 * 24 * 60 * 60,
          deduplicationKey: `technician-verification-${result.verification.id}-${data.status}`,
        }),
        enqueueEmail(
          data.status === "APPROVED"
            ? {
                type: "technician-approved",
                to: result.user.email,
                firstName: result.user.firstName,
              }
            : {
                type: "technician-rejected",
                to: result.user.email,
                firstName: result.user.firstName,
                reason: data.rejectionReason!,
              },
        ),
      ]);

      for (const delivery of deliveryResults) {
        if (delivery.status === "rejected") {
          logger.error("Failed to queue verification update", {
            verificationId: result.verification.id,
            error: delivery.reason,
          });
        }
      }

      return result.verification;
    } catch (error) {
      if (isNotFoundError(error)) {
        throw new Error("Technician verification not found");
      }
      logger.error("Error reviewing verification", { userId, error });
      throw error;
    }
  }
}
