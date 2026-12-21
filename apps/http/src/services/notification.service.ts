import { prisma } from "@handigo/db";
import {
  notificationIdSchema,
  notificationListSchema,
  notificationPreferenceSchema,
} from "validations";
import { AppError } from "../utils/error-handler";
import { ConversationService } from "./conversation.service";
import { cached, invalidateCache } from "./cache/cache.service";

export class NotificationService {
  static async list(userId: string, query: unknown) {
    const { cursor, limit } = notificationListSchema.parse(query);
    const rows = await prisma.notification.findMany({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: {
        id: true,
        type: true,
        title: true,
        body: true,
        data: true,
        readAt: true,
        createdAt: true,
      },
    });
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    return { data, nextCursor: hasMore ? data.at(-1)?.id ?? null : null };
  }

  static unreadCount(userId: string) {
    return cached(`user:${userId}:unread:notifications`, 60, () =>
      prisma.notification.count({ where: { userId, readAt: null } }),
    );
  }

  static async appBadgeCount(userId: string) {
    return cached(`user:${userId}:unread:app-badge`, 60, async () => {
      const [notificationCount, conversationCount] = await Promise.all([
        prisma.notification.count({
          where: {
            userId,
            readAt: null,
            type: { not: { startsWith: "MESSAGE_" } },
          },
        }),
        ConversationService.getUnreadTotal(userId),
      ]);
      return notificationCount + conversationCount;
    });
  }

  static async markRead(userId: string, params: unknown) {
    const { id } = notificationIdSchema.parse(params);
    const result = await prisma.notification.updateMany({
      where: { id, userId },
      data: { readAt: new Date() },
    });
    if (!result.count) throw new AppError("Notification not found", 404);
    await invalidateCache(
      `user:${userId}:unread:notifications`,
      `user:${userId}:unread:app-badge`,
    );
    return prisma.notification.findUniqueOrThrow({ where: { id } });
  }

  static async markAllRead(userId: string) {
    const result = await prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    await invalidateCache(
      `user:${userId}:unread:notifications`,
      `user:${userId}:unread:app-badge`,
    );
    return { updated: result.count };
  }

  static async remove(userId: string, params: unknown) {
    const { id } = notificationIdSchema.parse(params);
    const result = await prisma.notification.deleteMany({ where: { id, userId } });
    if (!result.count) throw new AppError("Notification not found", 404);
    await invalidateCache(
      `user:${userId}:unread:notifications`,
      `user:${userId}:unread:app-badge`,
    );
  }

  static preferences(userId: string) {
    return prisma.notificationPreference.upsert({
      where: { userId },
      create: { userId },
      update: {},
    });
  }

  static async updatePreferences(userId: string, input: unknown) {
    const data = notificationPreferenceSchema.parse(input);
    return prisma.notificationPreference.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
  }
}
