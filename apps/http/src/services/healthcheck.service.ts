import { prisma } from "@handigo/db";
import { appLogger as logger } from "logger";
import { redis } from "../libs/redis";

export async function checkDb(): Promise<"ok" | "error"> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return "ok";
  } catch {
    logger.error("Healthcheck: DB check failed");
    return "error";
  }
}

export async function checkRedis(): Promise<"ok" | "error"> {
  try {
    await redis.ping();
    return "ok";
  } catch {
    logger.error("Healthcheck: Redis check failed");
    return "error";
  }
}
