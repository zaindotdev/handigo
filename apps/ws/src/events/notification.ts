import type { EventBus } from "@handigo/events";
import type { Server } from "socket.io";

export function registerNotificationEvents(eventBus: EventBus, io: Server): void {
  void eventBus.subscribe("notification.created", (event) => {
    io.to(`user:${event.userId}`).emit("notification.created", event);
  });
}
