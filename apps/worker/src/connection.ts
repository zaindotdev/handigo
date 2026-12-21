import IORedis from "ioredis";

const connections = new Set<IORedis>();

export function createWorkerConnection(): IORedis {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) throw new Error("Missing required environment variable: REDIS_URL");
  const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
  connections.add(connection);
  return connection;
}

export async function closeWorkerConnections() {
  await Promise.all(
    [...connections].map(async (connection) => {
      if (connection.status !== "end") await connection.quit();
    }),
  );
  connections.clear();
}
