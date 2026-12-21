import { prisma } from "@handigo/db";
import { toSafeUser, type SafeUser } from "../../utils";
import { cached, invalidateCache } from "./cache.service";

const USER_CACHE_TTL_SECONDS = 300; // 5 minutes

function userCacheKey(userId: string): string {
  return `user:${userId}:me`;
}

export async function getCachedUser(userId: string): Promise<SafeUser | null> {
  return cached(userCacheKey(userId), USER_CACHE_TTL_SECONDS, async () => {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    return user ? toSafeUser(user) : null;
  });
}

export async function invalidateCachedUser(userId: string): Promise<void> {
  await invalidateCache(userCacheKey(userId));
}
