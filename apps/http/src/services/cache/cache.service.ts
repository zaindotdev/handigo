import { createHash } from "node:crypto";
import { redis } from "../../libs/redis";
import { appLogger as logger } from "logger";

const CACHE_PREFIX = "v1:";
const CACHE_TIMEOUT_MS = 750;

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("Redis cache timeout")), CACHE_TIMEOUT_MS),
    ),
  ]);
}

function jitter(ttlSeconds: number): number {
  const variance = ttlSeconds * 0.1;
  return Math.max(1, Math.round(ttlSeconds + (Math.random() * 2 - 1) * variance));
}

export function cacheKey(key: string): string {
  return `${CACHE_PREFIX}${key}`;
}

export function hashCacheParams(value: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(value))
    .digest("hex")
    .slice(0, 24);
}

export async function cached<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
): Promise<T> {
  const fullKey = cacheKey(key);
  let lock = false;
  try {
    const hit = await withTimeout(redis.get(fullKey));
    if (hit !== null) {
      logger.debug("Cache hit", { key: fullKey });
      return JSON.parse(hit) as T;
    }
    logger.debug("Cache miss", { key: fullKey });

    const lockKey = `${fullKey}:lock`;
    lock = (await withTimeout(redis.set(lockKey, "1", "EX", 5, "NX"))) === "OK";
    if (!lock) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      const rebuilt = await withTimeout(redis.get(fullKey));
      if (rebuilt !== null) return JSON.parse(rebuilt) as T;
    }

  } catch (error) {
    logger.warn("Redis cache unavailable; using database/source", { key: fullKey, error });
  }

  const value = await loader();
  if (lock) {
    try {
      await withTimeout(
        redis.set(fullKey, JSON.stringify(value), "EX", jitter(ttlSeconds)),
      );
      await withTimeout(redis.del(`${fullKey}:lock`));
    } catch (error) {
      logger.warn("Redis cache write failed", { key: fullKey, error });
    }
  }
  return value;
}

export async function invalidateCache(...keys: string[]): Promise<void> {
  if (!keys.length) return;
  try {
    await withTimeout(redis.del(...keys.map(cacheKey)));
  } catch (error) {
    logger.warn("Redis cache invalidation failed", { keys, error });
  }
}

export function roundedCoordinate(value: number, decimals: number): string {
  return value.toFixed(decimals);
}
