import { prisma } from "@handigo/db";
import { appLogger as logger } from "logger";
import { Server, type Socket } from "socket.io";
import jwt from "jsonwebtoken";
import { requireEnv } from "../utils";

interface SocketUser {
  userId: string;
  role: "CUSTOMER" | "TECHNICIAN" | "ADMIN";
}

interface AuthenticatedSocket extends Socket {
  data: {
    user: SocketUser;
  };
}

export class Connection {
  private readonly jwtSecret: string;

  constructor(private readonly io: Server) {
    this.jwtSecret = requireEnv("ACCESS_TOKEN_SECRET");
    this.registerAuthentication();
    this.registerConnection();
  }

  private registerAuthentication(): void {
    this.io.use(async (socket, next) => {
      const token = socket.handshake.auth?.token;

      if (!token || typeof token !== "string") {
        logger.warn("Socket authentication failed: token missing");
        return next(new Error("Authentication required"));
      }

      try {
        const decoded = jwt.verify(token, this.jwtSecret);

        if (
          typeof decoded !== "object" ||
          decoded === null ||
          typeof decoded.userId !== "string"
        ) {
          logger.warn("Socket authentication failed: invalid token payload");
          return next(new Error("Authentication failed"));
        }

        const user = await prisma.user.findUnique({
          where: {
            id: decoded.userId,
          },
          select: {
            id: true,
            role: true,
            status: true,
          },
        });

        if (!user) {
          logger.warn("Socket authentication failed: user not found", {
            userId: decoded.userId,
          });

          return next(new Error("Authentication failed"));
        }

        if (user.status !== "ACTIVE") {
          logger.warn("Socket authentication failed: account not active", {
            userId: user.id,
            status: user.status,
          });

          return next(new Error("Account is not active"));
        }

        socket.data.user = {
          userId: user.id,
          role: user.role,
        };

        next();
      } catch (error) {
        logger.warn("Socket authentication failed", {
          error: error instanceof Error
            ? { name: error.name, message: error.message }
            : { message: "Unknown authentication error" },
        });

        next(new Error("Authentication failed"));
      }
    });
  }

  private registerConnection(): void {
    this.io.on("connection", (socket) => {
      const authenticatedSocket = socket as AuthenticatedSocket;

      const user = authenticatedSocket.data.user;

      logger.info("Client connected", {
        socketId: socket.id,
        userId: user.userId,
        role: user.role,
      });

      this.joinUserRoom(authenticatedSocket);

      socket.on("disconnect", (reason) => {
        logger.info("Client disconnected", {
          socketId: socket.id,
          userId: user.userId,
          reason,
        });
      });
    });
  }

  private joinUserRoom(socket: AuthenticatedSocket): void {
    const { userId, role } = socket.data.user;

    socket.join(`user:${userId}`);
    logger.debug("User joined generic room", {
      userId,
      room: `user:${userId}`,
    });

    switch (role) {
      case "TECHNICIAN":
        socket.join(`technician:${userId}`);
        socket.join("technicians");
        logger.debug("Technician joined room", {
          userId,
          room: `technician:${userId}`,
        });
        break;

      case "CUSTOMER":
        socket.join(`customer:${userId}`);
        logger.debug("Customer joined room", {
          userId,
          room: `customer:${userId}`,
        });
        break;

      case "ADMIN":
        socket.join(`admin:${userId}`);
        logger.debug("Admin joined room", { userId, room: `admin:${userId}` });
        break;
    }
  }
}
