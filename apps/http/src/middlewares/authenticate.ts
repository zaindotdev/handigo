import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { requireEnv } from "../utils";
import { appLogger as logger } from "logger";
import { ApiResponse } from "../utils/response";
import { getCachedUser } from "../services/cache/user-cache.service";

const ACCESS_TOKEN_SECRET = requireEnv("ACCESS_TOKEN_SECRET");

export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const token =
      req.cookies?.accessToken || req.headers.authorization?.split(" ")[1];

    if (!token) {
      ApiResponse.error(res, "Access token missing", 401, "Unauthorized");
      return;
    }

    const decoded = jwt.verify(token, ACCESS_TOKEN_SECRET) as {
      userId: string;
    };

    const user = await getCachedUser(decoded.userId);

    if (!user) {
      ApiResponse.error(res, "User not found", 404, "Unauthorized");
      return;
    }

    if (user.status !== "ACTIVE") {
      ApiResponse.error(res, "Account is not active", 403, "Forbidden");
      return;
    }

    req.user = {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      avatarUrl: user.avatarUrl,
      role: user.role,
      status: user.status,
      hadOnboarded: user.hadOnboarded,
      authProvider: user.authProvider,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };

    next();
  } catch (error) {
    logger.error("Error in authenticate middleware:", { error });
    ApiResponse.error(res, "Authentication failed", 401, "Unauthorized", error);
  }
};
