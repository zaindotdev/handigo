import { Prisma, prisma } from "@handigo/db";
import { appLogger as logger } from "logger";
import type { MessageCreatedEvent } from "@handigo/events";
import { enqueueDomainEvent } from "@handigo/jobs/client";
import { isNotFoundError } from "../utils/errors/prisma";
import { AppError } from "../utils/error-handler";
import {
  createConversationSchema,
  conversationListSchema,
  createMessageSchema,
  messageListSchema,
  type CreateConversationInput,
  type ConversationListQuery,
  type CreateMessageInput,
  type MessageListQuery,
} from "validations";

export class ConversationService {
  public static async createConversation(
    requestingUserId: string,
    data: CreateConversationInput,
  ) {
    try {
      const { serviceRequestId, targetUserId } =
        createConversationSchema.parse(data);

      if (targetUserId) {
        return await this.createDirectConversation(
          requestingUserId,
          targetUserId,
        );
      }

      if (!serviceRequestId) {
        throw new Error("Service request ID is required");
      }

      const serviceRequest = await prisma.serviceRequest.findUnique({
        where: { id: serviceRequestId },
        include: {
          customer: { select: { userId: true } },
          technician: { select: { userId: true } },
          bids: {
            where: { bidStatus: "ACCEPTED" },
            take: 1,
            select: {
              technician: { select: { userId: true } },
            },
          },
        },
      });

      if (!serviceRequest) {
        throw new Error("Service request not found");
      }

      const technicianUserId =
        serviceRequest.technician?.userId ??
        serviceRequest.bids[0]?.technician.userId;

      if (!technicianUserId) {
        throw new Error(
          "A bid must be accepted before starting a conversation",
        );
      }

      const isRequesterInvolved =
        serviceRequest.customer.userId === requestingUserId ||
        technicianUserId === requestingUserId;

      if (!isRequesterInvolved) {
        throw new Error("You are not part of this service request");
      }

      const conversation = await prisma.conversation.upsert({
        where: { serviceRequestId },
        create: {
          serviceRequestId,
          participants: {
            create: [
              { userId: serviceRequest.customer.userId },
              { userId: technicianUserId },
            ],
          },
        },
        update: {},
      });

      return await this.getConversationById(conversation.id, requestingUserId);
    } catch (error) {
      logger.error("Error creating conversation", { requestingUserId, error });
      throw error;
    }
  }

  private static async createDirectConversation(
    requestingUserId: string,
    targetUserId: string,
  ) {
    let targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, status: true },
    });

    // Older professional links used TechnicianProfile.id in the URL. Resolve
    // those links as well so existing bookmarks open the correct user chat.
    if (!targetUser) {
      const technician = await prisma.technicianProfile.findUnique({
        where: { id: targetUserId },
        select: {
          user: { select: { id: true, status: true } },
        },
      });
      targetUser = technician?.user ?? null;
    }

    if (!targetUser || targetUser.status !== "ACTIVE") {
      throw new Error("Target user not found");
    }

    if (requestingUserId === targetUser.id) {
      throw new Error("You cannot start a conversation with yourself");
    }

    const directKey = [requestingUserId, targetUser.id].sort().join(":");
    const conversation = await prisma.conversation.upsert({
      where: { directKey },
      create: {
        directKey,
        participants: {
          create: [{ userId: requestingUserId }, { userId: targetUser.id }],
        },
      },
      update: {},
    });

    return await this.getConversationById(conversation.id, requestingUserId);
  }

  private static async assertParticipant(
    conversationId: string,
    userId: string,
  ) {
    const participant = await prisma.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
    });

    if (!participant || participant.leftAt) {
      throw new Error("You are not a participant in this conversation");
    }
    return participant;
  }

  private static visibleAfter(clearedAt: Date | null) {
    return clearedAt ? { createdAt: { gt: clearedAt } } : {};
  }

  private static async publishParticipantUpdate(
    participant: {
      conversationId: string;
      userId: string;
      pinnedAt: Date | null;
      clearedAt: Date | null;
      lastReadAt: Date | null;
      markedUnread: boolean;
      updatedAt: Date;
    },
    action: "READ" | "UNREAD" | "PINNED" | "UNPINNED" | "CLEARED",
  ) {
    try {
      await enqueueDomainEvent("conversation.updated", {
        userId: participant.userId,
        conversationId: participant.conversationId,
        action,
        pinnedAt: participant.pinnedAt?.toISOString() ?? null,
        clearedAt: participant.clearedAt?.toISOString() ?? null,
        lastReadAt: participant.lastReadAt?.toISOString() ?? null,
        markedUnread: participant.markedUnread,
        updatedAt: participant.updatedAt.toISOString(),
      });
    } catch (error) {
      logger.error("Failed to publish conversation.updated", {
        conversationId: participant.conversationId,
        userId: participant.userId,
        action,
        error,
      });
    }
  }

  public static async getConversationById(
    conversationId: string,
    userId: string,
  ) {
    try {
      await this.assertParticipant(conversationId, userId);

      const conversation = await prisma.conversation.findUnique({
        where: { id: conversationId },
        include: {
          participants: {
            where: { leftAt: null },
            select: {
              userId: true,
              lastReadAt: true,
              pinnedAt: true,
              clearedAt: true,
              markedUnread: true,
              updatedAt: true,
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  role: true,
                  technicianProfile: {
                    select: { ratings: { select: { rating: true } } },
                  },
                },
              },
            },
          },
          serviceRequest: { select: { id: true, title: true, status: true } },
        },
      });

      if (!conversation) {
        throw new Error("Conversation not found");
      }

      const mine = conversation.participants.find((item) => item.userId === userId);
      return {
        ...conversation,
        pinnedAt: mine?.pinnedAt ?? null,
        clearedAt: mine?.clearedAt ?? null,
        markedUnread: mine?.markedUnread ?? false,
        stateUpdatedAt: mine?.updatedAt.toISOString() ?? conversation.updatedAt.toISOString(),
      };
    } catch (error) {
      logger.error("Error fetching conversation", {
        conversationId,
        userId,
        error,
      });
      throw error;
    }
  }

  public static async listConversations(
    userId: string,
    query: ConversationListQuery,
  ) {
    try {
      const { page, limit } = conversationListSchema.parse(query);
      const skip = (page - 1) * limit;
      const visibility = Prisma.sql`
        cp."userId" = ${userId}
        AND cp."leftAt" IS NULL
        AND (
          cp."clearedAt" IS NULL
          OR EXISTS (
            SELECT 1 FROM "Message" m
            WHERE m."conversationId" = cp."conversationId"
              AND m."createdAt" > cp."clearedAt"
          )
        )
      `;
      const [ordered, totalRows] = await Promise.all([
        prisma.$queryRaw<Array<{ conversationId: string }>>(Prisma.sql`
          SELECT cp."conversationId"
          FROM "ConversationParticipant" cp
          INNER JOIN "Conversation" c ON c.id = cp."conversationId"
          WHERE ${visibility}
          ORDER BY cp."pinnedAt" DESC NULLS LAST, c."updatedAt" DESC, c.id DESC
          LIMIT ${limit} OFFSET ${skip}
        `),
        prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
          SELECT COUNT(*)::bigint AS count
          FROM "ConversationParticipant" cp
          WHERE ${visibility}
        `),
      ]);
      const ids = ordered.map((row) => row.conversationId);
      if (!ids.length) {
        return { data: [], total: Number(totalRows[0]?.count ?? 0), page, limit };
      }

      const records = await prisma.conversation.findMany({
        where: { id: { in: ids } },
        include: {
          participants: {
            where: { leftAt: null },
            select: {
              userId: true,
              lastReadAt: true,
              pinnedAt: true,
              clearedAt: true,
              markedUnread: true,
              updatedAt: true,
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  role: true,
                  technicianProfile: {
                    select: { ratings: { select: { rating: true } } },
                  },
                },
              },
            },
          },
          serviceRequest: { select: { id: true, title: true, status: true } },
        },
      });
      const byId = new Map(records.map((record) => [record.id, record]));
      const conversations = await Promise.all(
        ids.map(async (id) => {
          const conversation = byId.get(id)!;
          const participant = conversation.participants.find((item) => item.userId === userId)!;
          const cutoffs = [participant.lastReadAt, participant.clearedAt].filter(
            (value): value is Date => value !== null,
          );
          const unreadAfter = cutoffs.length
            ? new Date(Math.max(...cutoffs.map((value) => value.getTime())))
            : null;
          const [latest, unreadCount] = await Promise.all([
            prisma.message.findFirst({
              where: {
                conversationId: id,
                ...this.visibleAfter(participant.clearedAt),
              },
              orderBy: { createdAt: "desc" },
              include: { attachments: true },
            }),
            prisma.message.count({
              where: {
                conversationId: id,
                senderId: { not: userId },
                ...(unreadAfter ? { createdAt: { gt: unreadAfter } } : {}),
              },
            }),
          ]);
          return {
            ...conversation,
            messages: latest ? [latest] : [],
            unreadCount,
            pinnedAt: participant.pinnedAt,
            clearedAt: participant.clearedAt,
            markedUnread: participant.markedUnread,
            stateUpdatedAt: participant.updatedAt,
          };
        }),
      );

      return { data: conversations, total: Number(totalRows[0]?.count ?? 0), page, limit };
    } catch (error) {
      logger.error("Error listing conversations", { userId, error });
      throw error;
    }
  }

  public static async listMessages(
    conversationId: string,
    userId: string,
    query: MessageListQuery,
  ) {
    try {
      const participant = await this.assertParticipant(conversationId, userId);
      const { page, limit, before, cursor } = messageListSchema.parse(query);
      const skip = cursor ? 1 : (page - 1) * limit;

      const messages = await prisma.message.findMany({
        where: {
          conversationId,
          ...this.visibleAfter(participant.clearedAt),
          ...(before && { createdAt: { lt: before } }),
        },
        ...(cursor && { cursor: { id: cursor } }),
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: { attachments: true },
      });

      return messages;
    } catch (error) {
      logger.error("Error listing messages", { conversationId, userId, error });
      throw error;
    }
  }

  public static async getMessage(
    conversationId: string,
    messageId: string,
    userId: string,
  ) {
    const participant = await this.assertParticipant(conversationId, userId);
    const message = await prisma.message.findFirst({
      where: {
        id: messageId,
        conversationId,
        ...this.visibleAfter(participant.clearedAt),
      },
      include: { attachments: true },
    });
    if (!message) throw new AppError("Message not found", 404, "MESSAGE_NOT_FOUND");
    return message;
  }

  public static async getAttachment(
    conversationId: string,
    messageId: string,
    attachmentId: string,
    userId: string,
  ) {
    const participant = await this.assertParticipant(conversationId, userId);
    const attachment = await prisma.messageAttachment.findFirst({
      where: {
        id: attachmentId,
        messageId,
        message: {
          conversationId,
          ...this.visibleAfter(participant.clearedAt),
        },
      },
    });
    if (!attachment) {
      throw new AppError("Attachment not found", 404, "ATTACHMENT_NOT_FOUND");
    }
    return attachment;
  }

  public static async createMessage(
    conversationId: string,
    senderId: string,
    data: CreateMessageInput & {
      attachments?: Array<{
        url: string;
        publicId?: string;
        name: string;
        mimeType: string;
        size: number;
      }>;
    },
  ) {
    try {
      const { content } = createMessageSchema.parse(data);

      if (!content && !data.attachments?.length) {
        throw new Error("Message text or an attachment is required");
      }

      await this.assertParticipant(conversationId, senderId);

      const participants = await prisma.conversationParticipant.findMany({
        where: { conversationId, leftAt: null },
        select: { userId: true },
      });

      const [message] = await prisma.$transaction([
        prisma.message.create({
          data: {
            content,
            conversationId,
            senderId,
            attachments: data.attachments?.length
              ? { create: data.attachments }
              : undefined,
          },
          include: { attachments: true },
        }),
        prisma.conversation.update({
          where: { id: conversationId },
          data: { updatedAt: new Date() },
        }),
      ]);

      const recipientIds = participants
        .map((p) => p.userId)
        .filter((id) => id !== senderId);

      const event: MessageCreatedEvent = {
        conversationId,
        messageId: message.id,
        senderId,
        recipientIds,
        content,
        createdAt: message.createdAt.toISOString(),
        attachments: message.attachments.map((attachment) => ({
          id: attachment.id,
          url: attachment.url,
          name: attachment.name,
          mimeType: attachment.mimeType,
          size: attachment.size,
        })),
      };

      try {
        await enqueueDomainEvent("message.created", event);
      } catch (error) {
        // The message is already committed. A transient realtime failure must
        // not make the client retry and create a duplicate message.
        logger.error("Failed to publish message.created", {
          messageId: message.id,
          conversationId,
          error,
        });
      }

      return message;
    } catch (error) {
      logger.error("Error creating message", {
        conversationId,
        senderId,
        error,
      });
      throw error;
    }
  }

  public static async markAsRead(
    conversationId: string,
    userId: string,
  ) {
    try {
      const participant = await this.assertParticipant(conversationId, userId);

      const readAt = new Date();
      const unreadMessages = await prisma.message.findMany({
        where: {
          conversationId,
          senderId: { not: userId },
          readAt: null,
          ...this.visibleAfter(participant.clearedAt),
        },
        select: { id: true, senderId: true },
      });

      const [updatedParticipant] = await prisma.$transaction([
        prisma.conversationParticipant.update({
          where: { conversationId_userId: { conversationId, userId } },
          data: { lastReadAt: readAt, markedUnread: false },
        }),
        prisma.message.updateMany({
          where: { id: { in: unreadMessages.map((message) => message.id) } },
          data: { deliveredAt: readAt, readAt },
        }),
        prisma.notification.updateMany({
          where: {
            userId,
            type: "MESSAGE_NEW",
            readAt: null,
            data: { path: ["conversationId"], equals: conversationId },
          },
          data: { readAt },
        }),
      ]);

      const messagesBySender = new Map<string, typeof unreadMessages>();
      unreadMessages.forEach((message) => {
        messagesBySender.set(message.senderId, [
          ...(messagesBySender.get(message.senderId) ?? []),
          message,
        ]);
      });
      for (const [senderId, messages] of messagesBySender) {
        try {
          await enqueueDomainEvent("message.status", {
            messageIds: messages.map((message) => message.id),
            conversationId,
            senderId,
            recipientId: userId,
            status: "READ",
            occurredAt: readAt.toISOString(),
          });
        } catch (error) {
          logger.error("Failed to publish message read status", {
            conversationId,
            senderId,
            error,
          });
        }
      }
      await this.publishParticipantUpdate(updatedParticipant, "READ");
      return {
        participant: updatedParticipant,
        unreadTotal: await this.getUnreadTotal(userId),
      };
    } catch (error) {
      if (isNotFoundError(error)) {
        throw new Error("You are not a participant in this conversation");
      }
      logger.error("Error marking conversation as read", {
        conversationId,
        userId,
        error,
      });
      throw error;
    }
  }

  public static async markAsUnread(conversationId: string, userId: string) {
    await this.assertParticipant(conversationId, userId);
    const participant = await prisma.conversationParticipant.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { markedUnread: true },
    });
    await this.publishParticipantUpdate(participant, "UNREAD");
    return { participant, unreadTotal: await this.getUnreadTotal(userId) };
  }

  public static async pin(conversationId: string, userId: string) {
    await this.assertParticipant(conversationId, userId);
    const participant = await prisma.$transaction(
      async (tx) => {
        const current = await tx.conversationParticipant.findUniqueOrThrow({
          where: { conversationId_userId: { conversationId, userId } },
        });
        if (current.pinnedAt) return current;
        const pinnedCount = await tx.conversationParticipant.count({
          where: { userId, leftAt: null, pinnedAt: { not: null } },
        });
        if (pinnedCount >= 3) {
          throw new AppError(
            "You can pin up to 3 chats.",
            409,
            "PIN_LIMIT_REACHED",
          );
        }
        return tx.conversationParticipant.update({
          where: { conversationId_userId: { conversationId, userId } },
          data: { pinnedAt: new Date() },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    await this.publishParticipantUpdate(participant, "PINNED");
    return { participant, unreadTotal: await this.getUnreadTotal(userId) };
  }

  public static async unpin(conversationId: string, userId: string) {
    await this.assertParticipant(conversationId, userId);
    const participant = await prisma.conversationParticipant.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { pinnedAt: null },
    });
    await this.publishParticipantUpdate(participant, "UNPINNED");
    return { participant, unreadTotal: await this.getUnreadTotal(userId) };
  }

  public static async clearForUser(conversationId: string, userId: string) {
    await this.assertParticipant(conversationId, userId);
    const clearedAt = new Date();
    const [participant] = await prisma.$transaction([
      prisma.conversationParticipant.update({
        where: { conversationId_userId: { conversationId, userId } },
        data: { clearedAt, pinnedAt: null, markedUnread: false },
      }),
      prisma.notification.updateMany({
        where: {
          userId,
          type: "MESSAGE_NEW",
          readAt: null,
          data: { path: ["conversationId"], equals: conversationId },
        },
        data: { readAt: clearedAt },
      }),
    ]);
    await this.publishParticipantUpdate(participant, "CLEARED");
    return { participant, unreadTotal: await this.getUnreadTotal(userId) };
  }

  public static async getUnreadTotal(userId: string) {
    const rows = await prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
      SELECT COALESCE(SUM(
        CASE
          WHEN counts."unreadCount" = 0 AND counts."markedUnread" = true THEN 1
          ELSE counts."unreadCount"
        END
      ), 0)::bigint AS total
      FROM (
        SELECT
          cp."markedUnread",
          (
            SELECT COUNT(*)::bigint
            FROM "Message" m
            WHERE m."conversationId" = cp."conversationId"
              AND m."senderId" <> ${userId}
              AND m."createdAt" > COALESCE(
                GREATEST(cp."lastReadAt", cp."clearedAt"),
                '-infinity'::timestamp
              )
          ) AS "unreadCount"
        FROM "ConversationParticipant" cp
        WHERE cp."userId" = ${userId}
          AND cp."leftAt" IS NULL
          AND (
            cp."clearedAt" IS NULL
            OR EXISTS (
              SELECT 1 FROM "Message" visible
              WHERE visible."conversationId" = cp."conversationId"
                AND visible."createdAt" > cp."clearedAt"
            )
          )
      ) counts
    `);
    return Number(rows[0]?.total ?? 0);
  }
}
