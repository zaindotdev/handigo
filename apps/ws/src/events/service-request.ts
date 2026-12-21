import { prisma } from "@handigo/db";
import { appLogger as logger } from "logger";
import { EventBus } from "@handigo/events";
import type { Server } from "socket.io";

interface NearbyTechnician {
  id: string;
  userId: string;
  distanceMeters: number;
}

export function registerServiceRequestEvents(
  eventBus: EventBus,
  io: Server,
): void {
  eventBus.subscribe("service-request.created", async (event) => {
    const {
      serviceRequestId,
      customerId,
      latitude,
      longitude,
      serviceId,
      urgencyLevel,
    } = event;

    /*
     * Validate event payload.
     *
     * Use == null for coordinates because 0 is a valid
     * latitude/longitude value.
     */
    if (
      !serviceRequestId ||
      !customerId ||
      latitude == null ||
      longitude == null ||
      !serviceId ||
      !urgencyLevel
    ) {
      logger.error("Invalid service request event payload", {
        event,
      });

      return;
    }

    logger.info("Received service request created event", {
      serviceRequestId,
      customerId,
      serviceId,
      latitude,
      longitude,
      urgencyLevel,
    });

    try {
      /* Find verified, available, nearby technicians who provide this service. */
      const technicians = await prisma.$queryRaw<NearbyTechnician[]>`
        SELECT
          tp.id,
          tp."userId",

          ST_Distance(
            tp."currentLocation",
            ST_SetSRID(
              ST_MakePoint(${longitude}, ${latitude}),
              4326
            )::geography
          )::double precision AS "distanceMeters"

        FROM "TechnicianProfile" tp

        INNER JOIN "Verification" v
          ON v."technicianId" = tp.id

        INNER JOIN "_ServiceCategoryToTechnicianProfile" tc
          ON tc."B" = tp.id AND tc."A" = ${serviceId}

        WHERE
          tp."availabilityStatus" = true

          AND v.status = 'APPROVED'

          AND tp."currentLocation" IS NOT NULL

          AND ST_DWithin(
            tp."currentLocation",
            ST_SetSRID(
              ST_MakePoint(${longitude}, ${latitude}),
              4326
            )::geography,
            tp."serviceRadiusInKm" * 1000
          )

        ORDER BY "distanceMeters" ASC
      `;

      /*
       * Deliver the service request only to the
       * technicians who matched the geographic query.
       */
      for (const technician of technicians) {
        io.to(`technician:${technician.userId}`).emit(
          "service-request.created",
          {
            serviceRequestId,
            customerId,
            serviceId,
            urgencyLevel,
            distanceMeters: Number(technician.distanceMeters),
          },
        );
      }

      logger.info("Service request delivered to technicians", {
        serviceRequestId,
        technicianCount: technicians.length,
      });
    } catch (error) {
      /*
       * Do not throw here unless you intentionally want your
       * EventBus to treat this as a failed event.
       *
       * The event has already been received. Logging the error
       * allows the WS process to continue handling future events.
       */
      logger.error("Error processing service request created event", {
        serviceRequestId,
        error,
      });
    }
  });

  void eventBus.subscribe("service-request.updated", (event) => {
    io.to("technicians").emit("service-request.updated", event);
  });

  void eventBus.subscribe("service-request.deleted", (event) => {
    io.to("technicians").emit("service-request.deleted", event);
  });
}
