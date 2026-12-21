import Redis from "ioredis";
import { createAdapter } from "@socket.io/redis-adapter";
import type { Server } from "socket.io";
import { RedisPresence } from "./presence";

export async function configureScaling(
  io: Server,
  redisUrl: string,
  key = "handigo:socket.io",
) {
  const pub = new Redis(redisUrl, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    commandTimeout: 3000,
  });
  const sub = pub.duplicate();
  const presenceRedis = pub.duplicate();
  try {
    await Promise.all([pub.connect(), sub.connect(), presenceRedis.connect()]);
  } catch (error) {
    pub.disconnect();
    sub.disconnect();
    presenceRedis.disconnect();
    throw error;
  }
  io.adapter(
    createAdapter(pub, sub, { key, publishOnSpecificResponseChannel: true }),
  );
  const presence = new RedisPresence(presenceRedis);
  return {
    presence,
    async close() {
      try {
        await presence.close();
      } finally {
        pub.disconnect();
        sub.disconnect();
        presenceRedis.disconnect();
      }
    },
  };
}
