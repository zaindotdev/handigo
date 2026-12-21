import { appLogger as logger } from "logger";
import { EventBus } from "@handigo/events";
import { prisma } from "@handigo/db";
import type { Server } from "socket.io";

async function getOffer(bidId: string) {
  const offer = await prisma.bid.findUnique({
    where: { id: bidId },
    include: {
      technician: {
        select: {
          userId: true,
          availabilityStatus: true,
          user: { select: { firstName: true, lastName: true } },
          ratings: { select: { rating: true } },
          serviceCategories: { select: { id: true, name: true } },
        },
      },
    },
  });
  return offer ? { ...offer, amount: offer.amount.toString() } : null;
}

export const registerBidEvents = (eventBus: EventBus, io: Server): void => {
  eventBus.subscribe("bid.created", async (event) => {
    const {
      bidId,
      technicianId,
      serviceRequestId,
      customerId,
      technicianUserId,
      customerUserId,
    } = event;

    if (
      !bidId ||
      !technicianId ||
      !serviceRequestId ||
      !customerId ||
      !technicianUserId ||
      !customerUserId
    ) {
      logger.error("Invalid bid.created event payload", { event });
      return;
    }

    logger.info("Received bid.created event", {
      bidId,
      technicianId,
      serviceRequestId,
      customerId,
    });

    try {
      const offer = await getOffer(bidId);
      io.to(`customer:${customerUserId}`).emit("bid.created", {
        bidId,
        serviceRequestId,
        technicianId,
        offer,
      });
      io.to(`technician:${technicianUserId}`).emit("bid.created", {
        bidId,
        serviceRequestId,
        technicianId,
        offer,
      });

      logger.info("bid.created delivered", {
        bidId,
        serviceRequestId,
        customerRoom: `customer:${customerUserId}`,
        technicianRoom: `technician:${technicianUserId}`,
      });
    } catch (error) {
      logger.error("Error handling bid.created event", {
        bidId,
        serviceRequestId,
        error,
      });
    }
  });

  eventBus.subscribe("bid.updated", async (event) => {
    const {
      bidId,
      technicianId,
      serviceRequestId,
      customerId,
      technicianUserId,
      customerUserId,
    } = event;

    if (
      !bidId ||
      !technicianId ||
      !serviceRequestId ||
      !customerId ||
      !technicianUserId ||
      !customerUserId
    ) {
      logger.error("Invalid bid.updated event payload", { event });
      return;
    }

    logger.info("Received bid.updated event", {
      bidId,
      technicianId,
      serviceRequestId,
      customerId,
    });

    try {
      const offer = await getOffer(bidId);
      io.to(`customer:${customerUserId}`).emit("bid.updated", {
        bidId,
        serviceRequestId,
        technicianId,
        offer,
      });
      io.to(`technician:${technicianUserId}`).emit("bid.updated", {
        bidId,
        serviceRequestId,
        technicianId,
        offer,
      });
    } catch (error) {
      logger.error("Error handling bid.updated event", {
        bidId,
        serviceRequestId,
        error,
      });
    }
  });

  eventBus.subscribe("bid.accepted", async (event) => {
    const {
      bidId,
      serviceRequestId,
      technicianId,
      customerId,
      technicianUserId,
      customerUserId,
    } = event;

    if (
      !bidId ||
      !serviceRequestId ||
      !technicianId ||
      !customerId ||
      !technicianUserId ||
      !customerUserId
    ) {
      logger.error("Invalid bid.accepted event payload", { event });
      return;
    }

    logger.info("Received bid.accepted event", {
      bidId,
      serviceRequestId,
      technicianId,
      customerId,
    });

    try {
      const offer = await getOffer(bidId);
      io.to(`technician:${technicianUserId}`).emit("bid.accepted", {
        bidId,
        serviceRequestId,
        offer,
      });
      io.to(`customer:${customerUserId}`).emit("bid.accepted", {
        bidId,
        serviceRequestId,
        offer,
      });
    } catch (error) {
      logger.error("Error handling bid.accepted event", {
        bidId,
        serviceRequestId,
        error,
      });
    }
  });

  eventBus.subscribe("bid.rejected", async (event) => {
    const {
      bidId,
      serviceRequestId,
      technicianId,
      customerId,
      technicianUserId,
      customerUserId,
    } = event;

    if (
      !bidId ||
      !serviceRequestId ||
      !technicianId ||
      !customerId ||
      !technicianUserId ||
      !customerUserId
    ) {
      logger.error("Invalid bid.rejected event payload", { event });
      return;
    }

    logger.info("Received bid.rejected event", {
      bidId,
      serviceRequestId,
      technicianId,
      customerId,
    });

    try {
      const offer = await getOffer(bidId);
      io.to(`technician:${technicianUserId}`).emit("bid.rejected", {
        bidId,
        serviceRequestId,
        offer,
      });
      io.to(`customer:${customerUserId}`).emit("bid.rejected", {
        bidId,
        serviceRequestId,
        offer,
      });
    } catch (error) {
      logger.error("Error handling bid.rejected event", {
        bidId,
        serviceRequestId,
        error,
      });
    }
  });

  eventBus.subscribe("bid.deleted", async (event) => {
    const {
      bidId,
      serviceRequestId,
      technicianId,
      customerId,
      technicianUserId,
      customerUserId,
    } = event;

    if (!bidId || !serviceRequestId) {
      logger.error("Invalid bid.deleted event payload", { event });
      return;
    }

    logger.info("Received bid.deleted event", {
      bidId,
      serviceRequestId,
      technicianId,
      customerId,
    });

    try {
      if (customerUserId) {
        io.to(`customer:${customerUserId}`).emit("bid.deleted", {
          bidId,
          serviceRequestId,
        });
      }
      if (technicianUserId) {
        io.to(`technician:${technicianUserId}`).emit("bid.deleted", {
          bidId,
          serviceRequestId,
        });
      }
    } catch (error) {
      logger.error("Error handling bid.deleted event", {
        bidId,
        serviceRequestId,
        error,
      });
    }
  });
};
