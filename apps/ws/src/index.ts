import "./env";
import { createServer } from "http";
import express from "express";
import { Server } from "socket.io";
import { appLogger as logger } from "logger";
import { EventBus } from "@handigo/events";
import { prisma, pool } from "@handigo/db";
import { requireEnv } from "./utils";
import { Connection } from "./socket";
import { registerServiceRequestEvents } from "./events/service-request";
import { registerBidEvents } from "./events/bid";
import { registerJobEvents } from "./events/job";
import {
  registerConversationEvents,
  registerConversationSocketEvents,
} from "./events/conversation";
import { registerNotificationEvents } from "./events/notification";

const CORS_ORIGIN = process.env.CORS_ORIGIN || "http://localhost:3000";

const PORT = Number(process.env.PORT ?? "8001");
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535)
  throw new Error("PORT must be a valid TCP port");

const app = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: CORS_ORIGIN.split(","),
    methods: ["GET", "POST"],
    credentials: true,
  },
});

const eventBus = new EventBus(requireEnv("REDIS_URL"));

new Connection(io);

registerServiceRequestEvents(eventBus, io);
registerBidEvents(eventBus, io);
registerJobEvents(eventBus, io);
registerConversationEvents(eventBus, io);
registerConversationSocketEvents(eventBus, io);
registerNotificationEvents(eventBus, io);

app.use((req, res, next) => {
  res.on("finish", () => {
    logger.info(`${req.method} ${req.url} ${res.statusCode}`);
  });
  next();
});

app.get("/health", (_req, res) => res.status(200).json({ status: "ok" }));

app.get("/", (req, res) => {
  res.status(200).json({
    message: "WebSocket server is running.",
    data: {
      port: PORT,
      corsOrigin: CORS_ORIGIN,
    },
  });
});

httpServer.listen(PORT, "0.0.0.0", () => {
  logger.info(`WebSocket server is running on port ${PORT}`);
});

let shuttingDown = false;
const shutdown = async (signal: string) => {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received, shutting down WebSocket server`);
  const timeout = setTimeout(() => {
    logger.error("WebSocket shutdown timed out");
    process.exit(1);
  }, 30_000);
  timeout.unref();
  await new Promise<void>((resolve) => io.close(() => resolve()));
  await eventBus.disconnect();
  await prisma.$disconnect();
  await pool.end();
  clearTimeout(timeout);
  process.exit(0);
};

process.once("SIGTERM", () => void shutdown("SIGTERM"));
process.once("SIGINT", () => void shutdown("SIGINT"));
