import { prisma } from "@handigo/db";
import type { NotificationPriority } from "@handigo/jobs";
import { appLogger as logger } from "logger";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const EXPO_RECEIPTS_URL = "https://exp.host/--/api/v2/push/getReceipts";
const EXPO_CHUNK_SIZE = 100;

type ExpoPushTicket = {
  status: "ok" | "error";
  id?: string;
  message?: string;
  details?: { error?: string };
};

interface PushInput {
  userId: string;
  notificationId: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, string>;
  channelId: string;
  priority: NotificationPriority;
  ttl: number;
}

function chunks<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

export async function sendUserPushNotification(input: PushInput) {
  const role = input.data.role;
  const tokens = await prisma.pushToken.findMany({
    where: {
      userId: input.userId,
      isActive: true,
      ...(role === "CUSTOMER" || role === "TECHNICIAN" ? { role } : {}),
    },
    select: { token: true },
  });
  if (!tokens.length) return [];

  const accessToken = process.env.EXPO_ACCESS_TOKEN?.trim();
  if (!accessToken) {
    throw new Error("EXPO_ACCESS_TOKEN is required for Expo push delivery");
  }

  const unreadCount = await prisma.notification.count({
    where: { userId: input.userId, readAt: null },
  });
  const pushData = {
    ...input.data,
    notificationId: input.notificationId,
    type: input.type,
  };
  if (Buffer.byteLength(JSON.stringify(pushData), "utf8") > 3500) {
    throw new Error(`Notification payload ${input.notificationId} is too large`);
  }

  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
    Authorization: `Bearer ${accessToken}`,
  };

  const receiptTickets: Array<{ id: string; token: string }> = [];
  for (const tokenChunk of chunks(tokens, EXPO_CHUNK_SIZE)) {
    const response = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(
        tokenChunk.map(({ token }) => ({
          to: token,
          title: input.title,
          body: input.body,
          sound: "default",
          priority: input.priority,
          channelId: input.channelId,
          badge: unreadCount,
          ttl: input.ttl,
          data: pushData,
        })),
      ),
    });

    if (!response.ok) {
      throw new Error(
        `Expo push request failed (${response.status}): ${await response.text()}`,
      );
    }

    const result = (await response.json()) as { data?: ExpoPushTicket[] };
    const tickets = result.data ?? [];
    const invalidTokens = tickets.flatMap((ticket, index) =>
      ticket.status === "error" &&
      ticket.details?.error === "DeviceNotRegistered" &&
      tokenChunk[index]
        ? [tokenChunk[index].token]
        : [],
    );
    if (invalidTokens.length) {
      await prisma.pushToken.updateMany({
        where: { token: { in: invalidTokens } },
        data: { isActive: false },
      });
    }

    tickets.forEach((ticket, index) => {
      const token = tokenChunk[index]?.token;
      if (ticket.status === "ok" && ticket.id && token) {
        receiptTickets.push({ id: ticket.id, token });
      }
      if (ticket.status === "error") {
        logger.warn("Expo rejected a push notification", {
          notificationId: input.notificationId,
          tokenSuffix: tokenChunk[index]?.token.slice(-8),
          message: ticket.message,
          error: ticket.details?.error,
        });
      }
    });
  }
  return receiptTickets;
}

export async function checkPushReceipts(
  tickets: Array<{ id: string; token: string }>,
) {
  if (!tickets.length) return;
  const accessToken = process.env.EXPO_ACCESS_TOKEN?.trim();
  if (!accessToken) throw new Error("EXPO_ACCESS_TOKEN is required for Expo push receipts");

  const response = await fetch(EXPO_RECEIPTS_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ ids: tickets.map(({ id }) => id) }),
  });
  if (!response.ok) {
    throw new Error(`Expo receipt request failed (${response.status}): ${await response.text()}`);
  }

  const payload = (await response.json()) as {
    data?: Record<string, ExpoPushTicket>;
  };
  const invalidTokens = tickets.flatMap(({ id, token }) =>
    payload.data?.[id]?.details?.error === "DeviceNotRegistered" ? [token] : [],
  );
  if (invalidTokens.length) {
    await prisma.pushToken.updateMany({
      where: { token: { in: invalidTokens } },
      data: { isActive: false },
    });
  }

  for (const { id, token } of tickets) {
    const receipt = payload.data?.[id];
    if (receipt?.status === "error") {
      logger.warn("Expo reported a push delivery error", {
        receiptId: id,
        tokenSuffix: token.slice(-8),
        message: receipt.message,
        error: receipt.details?.error,
      });
    }
  }
}
