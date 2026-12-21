import type { Request, Response } from "express";
import { ZodError } from "zod";
import { appLogger as logger } from "logger";
import { PushTokenService } from "../services/push-token.service";
import { NotificationService } from "../services/notification.service";
import { ApiResponse } from "../utils/response";
import { AppError } from "../utils/error-handler";
import { enqueueNotification } from "@handigo/jobs/client";

function failure(res: Response, error: unknown) {
  logger.error("Notification request failed", { error });
  if (error instanceof ZodError) {
    return ApiResponse.badRequest(res, error.issues.map((issue) => issue.message).join(", "));
  }
  if (error instanceof AppError) {
    return ApiResponse.error(res, error.message, error.status, error.code, error.details);
  }
  return ApiResponse.internal(res);
}

export class NotificationController {
  static async test(req: Request, res: Response) {
    try {
      if (process.env.NODE_ENV === "production") return ApiResponse.notFound(res);
      const type = req.body.type as
        "jobs" | "bids" | "messages" | "payments" | "verification" | "general";
      const role = req.user!.role;
      if (role === "ADMIN")
        return ApiResponse.badRequest(res, "Use a customer or technician account");
      const copy = (
        {
          jobs: ["Test job alert", "A Handigo job update is ready to review."],
          bids: ["Test bid alert", "A new bid update is ready to review."],
          messages: ["Test message", "You received a test Handigo message."],
          payments: ["Test payment update", "Your Handigo payment status was updated."],
          verification: ["Test verification update", "Your verification status was updated."],
          general: ["Test Handigo update", "Your notification setup is working."],
        } as const
      )[type];
      const channelId =
        type === "payments" || type === "general"
          ? "handigo-updates"
          : type === "jobs" || type === "bids" || type === "messages" || type === "verification"
            ? type
            : "handigo-updates";
      await enqueueNotification({
        kind: "direct",
        userId: req.user!.id,
        type: `TEST_${type.toUpperCase()}`,
        title: copy[0],
        body: copy[1],
        data: {
          role,
          url: role === "TECHNICIAN" ? "/(technician)/notifications" : "/(customer)/notifications",
        },
        channelId,
        priority: type === "jobs" || type === "bids" || type === "messages" ? "high" : "default",
        ttl: 60 * 60,
        deduplicationKey: `test-${req.user!.id}-${type}-${Date.now()}`,
      });
      return ApiResponse.success(res, { queued: true, type });
    } catch (error) {
      return failure(res, error);
    }
  }
  static async list(req: Request, res: Response) {
    try {
      const result = await NotificationService.list(req.user!.id, req.query);
      return ApiResponse.success(res, result.data, 200, { nextCursor: result.nextCursor });
    } catch (error) {
      return failure(res, error);
    }
  }

  static async unreadCount(req: Request, res: Response) {
    try {
      return ApiResponse.success(res, {
        count: await NotificationService.unreadCount(req.user!.id),
      });
    } catch (error) {
      return failure(res, error);
    }
  }

  static async appBadgeCount(req: Request, res: Response) {
    try {
      return ApiResponse.success(res, {
        count: await NotificationService.appBadgeCount(req.user!.id),
      });
    } catch (error) {
      return failure(res, error);
    }
  }

  static async markRead(req: Request, res: Response) {
    try {
      return ApiResponse.success(res, await NotificationService.markRead(req.user!.id, req.params));
    } catch (error) {
      return failure(res, error);
    }
  }

  static async markAllRead(req: Request, res: Response) {
    try {
      return ApiResponse.success(res, await NotificationService.markAllRead(req.user!.id));
    } catch (error) {
      return failure(res, error);
    }
  }

  static async remove(req: Request, res: Response) {
    try {
      await NotificationService.remove(req.user!.id, req.params);
      return ApiResponse.noContent(res);
    } catch (error) {
      return failure(res, error);
    }
  }

  static async preferences(req: Request, res: Response) {
    try {
      return ApiResponse.success(res, await NotificationService.preferences(req.user!.id));
    } catch (error) {
      return failure(res, error);
    }
  }

  static async updatePreferences(req: Request, res: Response) {
    try {
      return ApiResponse.success(
        res,
        await NotificationService.updatePreferences(req.user!.id, req.body),
      );
    } catch (error) {
      return failure(res, error);
    }
  }
  static async registerPushToken(req: Request, res: Response) {
    try {
      const token = await PushTokenService.register(req.user!.id, req.user!.role, req.body);
      return ApiResponse.success(res, token);
    } catch (error) {
      return failure(res, error);
    }
  }

  static async unregisterPushToken(req: Request, res: Response) {
    try {
      await PushTokenService.unregister(req.user!.id, req.query);
      return ApiResponse.success(res, { message: "Push token removed" });
    } catch (error) {
      return failure(res, error);
    }
  }
}
