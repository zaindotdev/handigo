import "./env";
import "./libs/instruments";
import type { Server } from "node:http";
import { appLogger as logger } from "logger";
import { prisma, pool } from "@handigo/db";
import { redis } from "./libs/redis";
import { closeJobClient } from "@handigo/jobs/client";

const PORT = Number(process.env.PORT || "8000");
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error("PORT must be a valid TCP port");
}

const SHUTDOWN_TIMEOUT_MS = 30_000;

function describeError(error: unknown): string {
  if (error instanceof Error) return error.stack ?? error.message;
  return String(error);
}

let server: Server | undefined;
let shuttingDown = false;

async function closeServer(): Promise<void> {
  const current = server;
  if (!current) return;
  await new Promise<void>((resolve, reject) => {
    current.close((error) => (error ? reject(error) : resolve()));
    // Keep-alive connections would otherwise hold close() open until timeout.
    current.closeIdleConnections?.();
  });
}

async function shutdown(reason: string, exitCode = 0): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${reason} received, shutting down gracefully`);

  const timeout = setTimeout(() => {
    logger.error("Shutdown timed out");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  timeout.unref();

  let code = exitCode;

  // Stop accepting requests first, then release dependencies in order.
  // Each step is isolated so one failure does not skip the remaining cleanup.
  const steps: Array<[string, () => Promise<unknown>]> = [
    ["http server", closeServer],
    ["job client", () => closeJobClient()],
    ["redis", () => redis.quit()],
    ["prisma", () => prisma.$disconnect()],
    ["pg pool", () => pool.end()],
  ];

  for (const [name, close] of steps) {
    try {
      await close();
    } catch (error) {
      code = 1;
      logger.error(`Failed to close ${name}: ${describeError(error)}`);
    }
  }

  clearTimeout(timeout);
  process.exit(code);
}

process.once("SIGTERM", () => void shutdown("SIGTERM"));
process.once("SIGINT", () => void shutdown("SIGINT"));
process.on("unhandledRejection", (reason) => {
  logger.error(`Unhandled rejection: ${describeError(reason)}`);
  void shutdown("unhandledRejection", 1);
});
process.on("uncaughtException", (error) => {
  logger.error(`Uncaught exception: ${describeError(error)}`);
  void shutdown("uncaughtException", 1);
});

async function main() {
  try {
    const { app } = await import("./app");

    try {
      await prisma.$connect();
      logger.info("Connected to the database");
    } catch (error) {
      logger.error("Failed to connect to the database");
      throw error;
    }

    try {
      const reply = await redis.ping();
      if (reply !== "PONG") {
        throw new Error(`Unexpected Redis ping reply: ${String(reply)}`);
      }

      logger.info("Connected to Redis");
    } catch (error) {
      logger.error("Failed to connect to Redis");
      throw error;
    }

    await new Promise<void>((resolve, reject) => {
      const instance = app.listen(PORT, "0.0.0.0", () => {
        logger.info(`Server is running on port ${PORT}`);
        resolve();
      });
      // Listen errors (e.g. EADDRINUSE) are emitted, not thrown.
      instance.once("error", reject);
      server = instance;
    });
  } catch (error) {
    logger.error(`Startup failed: ${describeError(error)}`);
    await shutdown("startup failure", 1);
  }
}

void main();
