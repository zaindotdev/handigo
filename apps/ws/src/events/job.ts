import { EventBus } from "@handigo/events";
import type { JobStatusEvent } from "@handigo/events";
import type { Server } from "socket.io";

export const registerJobEvents = (eventBus: EventBus, io: Server): void => {
  const forward = (
    eventName:
      "job.completion-requested" | "job.completion-rejected" | "job.completed",
  ) => {
    eventBus.subscribe(eventName, (event: JobStatusEvent) => {
      const payload = {
        serviceRequestId: event.serviceRequestId,
        contractId: event.contractId,
        occurredAt: event.occurredAt,
      };
      io.to(`user:${event.customerUserId}`).emit(eventName, payload);
      io.to(`user:${event.technicianUserId}`).emit(eventName, payload);
    });
  };

  forward("job.completion-requested");
  forward("job.completion-rejected");
  forward("job.completed");
};
