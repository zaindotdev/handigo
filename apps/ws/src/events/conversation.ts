import { prisma } from "@handigo/db";
import { appLogger as logger } from "logger";
import { EventBus } from "@handigo/events";
import type { Server, Socket } from "socket.io";

interface AuthenticatedSocket extends Socket {
  data: { user: { userId: string } };
}

const offlineTimers = new Map<string, ReturnType<typeof setTimeout>>();

async function canAccessConversation(conversationId: string, userId: string) {
  return Boolean(
    await prisma.conversationParticipant.findFirst({
      where: { conversationId, userId, leftAt: null },
      select: { id: true },
    }),
  );
}

async function notifyConversationPeers(
  io: Server,
  userId: string,
  isOnline: boolean,
) {
  const participants = await prisma.conversationParticipant.findMany({
    where: { userId, leftAt: null },
    select: {
      conversation: {
        select: {
          participants: {
            where: { userId: { not: userId }, leftAt: null },
            select: { userId: true },
          },
        },
      },
    },
  });

  const peerIds = new Set(
    participants.flatMap(({ conversation }) =>
      conversation.participants.map((participant) => participant.userId),
    ),
  );

  peerIds.forEach((peerId) => {
    io.to(`user:${peerId}`).emit("presence.changed", { userId, isOnline });
  });
}

async function markPendingMessagesDelivered(
  eventBus: EventBus,
  userId: string,
) {
  const messages = await prisma.message.findMany({
    where: {
      senderId: { not: userId },
      deliveredAt: null,
      conversation: {
        participants: { some: { userId, leftAt: null } },
      },
    },
    select: { id: true, conversationId: true, senderId: true },
  });

  if (messages.length === 0) return;

  const deliveredAt = new Date();
  await prisma.message.updateMany({
    where: { id: { in: messages.map((message) => message.id) } },
    data: { deliveredAt },
  });

  const groups = new Map<string, typeof messages>();
  messages.forEach((message) => {
    const key = `${message.conversationId}:${message.senderId}`;
    groups.set(key, [...(groups.get(key) ?? []), message]);
  });

  for (const groupedMessages of groups.values()) {
    const first = groupedMessages[0];
    if (!first) continue;
    await eventBus.publish("message.status", {
      messageIds: groupedMessages.map((message) => message.id),
      conversationId: first.conversationId,
      senderId: first.senderId,
      recipientId: userId,
      status: "DELIVERED",
      occurredAt: deliveredAt.toISOString(),
    });
  }
}

export const registerConversationEvents = (
  eventBus: EventBus,
  io: Server,
): void => {
  eventBus.subscribe("message.created", async (event) => {
    const {
      messageId,
      conversationId,
      senderId,
      recipientIds,
      content,
      createdAt,
      attachments,
    } = event;

    if (
      !messageId ||
      !conversationId ||
      !senderId ||
      typeof content !== "string" ||
      !createdAt ||
      !Array.isArray(recipientIds) ||
      !Array.isArray(attachments)
    ) {
      logger.error("Invalid message.created event payload", { event });
      return;
    }

    for (const recipientId of recipientIds) {
      const recipientRoom = `user:${recipientId}`;
      io.to(recipientRoom).emit("message.created", {
        id: messageId,
        conversationId,
        senderId,
        content,
        createdAt,
        deliveredAt: null,
        readAt: null,
        attachments,
      });

      const sockets = await io.in(recipientRoom).fetchSockets();
      if (sockets.length === 0) continue;

      const deliveredAt = new Date();
      const updated = await prisma.message.updateMany({
        where: { id: messageId, deliveredAt: null },
        data: { deliveredAt },
      });

      if (updated.count > 0) {
        await eventBus.publish("message.status", {
          messageIds: [messageId],
          conversationId,
          senderId,
          recipientId,
          status: "DELIVERED",
          occurredAt: deliveredAt.toISOString(),
        });
      }
    }
  });

  eventBus.subscribe("message.status", (event) => {
    io.to(`user:${event.senderId}`).emit("message.status", event);
  });

  eventBus.subscribe("conversation.updated", (event) => {
    io.to(`user:${event.userId}`).emit("conversation.updated", event);
  });
};

export const registerConversationSocketEvents = (
  eventBus: EventBus,
  io: Server,
): void => {
  io.on("connection", (rawSocket) => {
    const socket = rawSocket as AuthenticatedSocket;
    const userId = socket.data.user.userId;
    const pendingOfflineTimer = offlineTimers.get(userId);
    if (pendingOfflineTimer) {
      clearTimeout(pendingOfflineTimer);
      offlineTimers.delete(userId);
    }

    void notifyConversationPeers(io, userId, true).catch((error) => {
      logger.error("Failed to publish online presence", { userId, error });
    });
    void markPendingMessagesDelivered(eventBus, userId).catch((error) => {
      logger.error("Failed to mark pending messages as delivered", {
        userId,
        error,
      });
    });

    socket.on(
      "conversation:join",
      async (
        { conversationId }: { conversationId?: string },
        acknowledge?: (result: { ok: boolean }) => void,
      ) => {
        if (
          !conversationId ||
          !(await canAccessConversation(conversationId, userId))
        ) {
          acknowledge?.({ ok: false });
          return;
        }
        await socket.join(`conversation:${conversationId}`);
        acknowledge?.({ ok: true });
      },
    );

    socket.on(
      "conversation:leave",
      ({ conversationId }: { conversationId?: string }) => {
        if (conversationId) socket.leave(`conversation:${conversationId}`);
      },
    );

    socket.on("typing", ({ conversationId }: { conversationId?: string }) => {
      if (
        !conversationId ||
        !socket.rooms.has(`conversation:${conversationId}`)
      ) {
        return;
      }
      socket.to(`conversation:${conversationId}`).emit("typing", {
        conversationId,
        userId,
      });
    });

    socket.on(
      "stopTyping",
      ({ conversationId }: { conversationId?: string }) => {
        if (
          !conversationId ||
          !socket.rooms.has(`conversation:${conversationId}`)
        ) {
          return;
        }
        socket.to(`conversation:${conversationId}`).emit("stopTyping", {
          conversationId,
          userId,
        });
      },
    );

    socket.on(
      "presence:check",
      async (
        { targetUserId }: { targetUserId?: string },
        acknowledge?: (result: { isOnline: boolean }) => void,
      ) => {
        if (!targetUserId) {
          acknowledge?.({ isOnline: false });
          return;
        }

        const sharedConversation = await prisma.conversation.findFirst({
          where: {
            AND: [
              { participants: { some: { userId, leftAt: null } } },
              {
                participants: {
                  some: { userId: targetUserId, leftAt: null },
                },
              },
            ],
          },
          select: { id: true },
        });

        if (!sharedConversation) {
          acknowledge?.({ isOnline: false });
          return;
        }

        const sockets = await io.in(`user:${targetUserId}`).fetchSockets();
        acknowledge?.({ isOnline: sockets.length > 0 });
      },
    );

    socket.on("disconnect", () => {
      const timer = setTimeout(() => {
        offlineTimers.delete(userId);
        void io
          .in(`user:${userId}`)
          .fetchSockets()
          .then((sockets) => {
            if (sockets.length === 0) {
              return notifyConversationPeers(io, userId, false);
            }
          })
          .catch((error) => {
            logger.error("Failed to publish offline presence", {
              userId,
              error,
            });
          });
      }, 1000);
      offlineTimers.set(userId, timer);
    });
  });
};
