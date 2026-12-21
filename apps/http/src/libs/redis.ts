import IORedis from "ioredis";

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

// maxRetriesPerRequest: null is required by BullMQ's blocking commands —
// do NOT reuse this connection for general-purpose caching elsewhere,
// it disables retry behavior that a cache client would normally want.
export const redis = new IORedis(requireEnv("REDIS_URL"), {
  maxRetriesPerRequest: null,
});
