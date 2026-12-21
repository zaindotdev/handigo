import { prisma } from "./index";

export interface MatchedTechnician {
  id: string;
  userId: string;
  distanceMeters: number;
}

// Shared by notification and live-event delivery. Each professional's own
// service radius determines eligibility; missing locations never match.
export async function findMatchingTechnicians(input: {
  serviceId: string;
  latitude: number;
  longitude: number;
}): Promise<MatchedTechnician[]> {
  const { serviceId, latitude, longitude } = input;
  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new Error("Invalid matching coordinates");
  }
  return prisma.$queryRaw<MatchedTechnician[]>`
    SELECT tp.id, tp."userId",
      ST_Distance(tp."currentLocation",
        ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography
      )::double precision AS "distanceMeters"
    FROM "TechnicianProfile" tp
    INNER JOIN "User" u ON u.id = tp."userId"
    INNER JOIN "Verification" v ON v."technicianId" = tp.id
    INNER JOIN "_ServiceCategoryToTechnicianProfile" tc
      ON tc."B" = tp.id AND tc."A" = ${serviceId}
    WHERE u.status = 'ACTIVE'
      AND v.status = 'APPROVED'
      AND tp."availabilityStatus" = true
      AND tp."currentLocation" IS NOT NULL
      AND ST_DWithin(tp."currentLocation",
        ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography,
        tp."serviceRadiusInKm" * 1000
      )
    ORDER BY "distanceMeters", tp.id
  `;
}
