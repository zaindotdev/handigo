import type { NextFunction, Request, Response } from "express";
import { redis } from "../libs/redis";
import { ApiResponse } from "../utils/response";

const WINDOW_SECONDS = 60;
const MAX_ACTIONS = 45;
const REDIS_TIMEOUT_MS = 150;

export async function conversationActionRateLimit(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const userId = req.user?.id;
  if (!userId || redis.status !== "ready") {
    next();
    return;
  }

  const key = `rate:conversation-actions:${userId}`;
  try {
    const operation = redis
      .multi()
      .incr(key)
      .expire(key, WINDOW_SECONDS, "NX")
      .exec();
    const timeout = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), REDIS_TIMEOUT_MS),
    );
    const result = await Promise.race([operation, timeout]);
    if (!result) {
      next();
      return;
    }
    const count = Number(result[0]?.[1] ?? 0);
    if (count > MAX_ACTIONS) {
      ApiResponse.error(
        res,
        "Too many conversation actions. Try again shortly.",
        429,
        "RATE_LIMITED",
      );
      return;
    }
  } catch {
    // Inbox actions remain available if Redis is temporarily unavailable.
  }
  next();
}
