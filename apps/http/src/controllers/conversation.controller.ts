import type { Request, Response } from "express";
import { ZodError } from "zod";
import { ConversationService } from "../services/conversation.service";
import { appLogger as logger } from "logger";
import { ApiResponse } from "../utils/response";
import type { ConversationListQuery, MessageListQuery } from "validations";
import { uploadOnCloudinary } from "../utils/cloudinary";
import { AppError } from "../utils/error-handler";

function resolveErrorStatus(error: unknown): {
  status: number;
  message: string;
  code?: string;
} {
  if (error instanceof AppError) {
    return { status: error.status, message: error.message, code: error.code };
  }
  if (error instanceof ZodError) {
    return {
      status: 400,
      message: error.issues.map((i) => i.message).join(", "),
    };
  }

  if (error instanceof Error) {
    switch (error.message) {
      case "Service request not found":
      case "Conversation not found":
      case "Target user not found":
        return { status: 404, message: error.message };
      case "Service request has no assigned technician yet":
      case "A bid must be accepted before starting a conversation":
      case "Service request ID is required":
      case "You cannot start a conversation with yourself":
      case "Message text or an attachment is required":
      case "One or more attachments could not be uploaded":
        return { status: 400, message: error.message };
      case "You are not part of this service request":
      case "You are not a participant in this conversation":
        return { status: 403, message: error.message };
      default:
        return { status: 500, message: "Internal Server Error" };
    }
  }

  return { status: 500, message: "Internal Server Error" };
}

export class ConversationController {
  public static async create(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        ApiResponse.error(res, "User not authenticated", 401, "Unauthorized");
        return;
      }

      const conversation = await ConversationService.createConversation(
        userId,
        req.body,
      );
      ApiResponse.created(res, conversation);
    } catch (error) {
      logger.error("Error creating conversation", { error });
      const { status, message, code } = resolveErrorStatus(error);
      ApiResponse.error(res, message, status, code);
    }
  }

  public static async getById(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        ApiResponse.error(res, "User not authenticated", 401, "Unauthorized");
        return;
      }

      const conversation = await ConversationService.getConversationById(
        req.params.id as string,
        userId,
      );
      ApiResponse.success(res, conversation, 200);
    } catch (error) {
      logger.error("Error fetching conversation", { error });
      const { status, message } = resolveErrorStatus(error);
      ApiResponse.error(res, message, status);
    }
  }

  public static async list(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        ApiResponse.error(res, "User not authenticated", 401, "Unauthorized");
        return;
      }

      const result = await ConversationService.listConversations(
        userId,
        req.query as unknown as ConversationListQuery,
      );
      ApiResponse.success(res, result, 200);
    } catch (error) {
      logger.error("Error listing conversations", { error });
      const { status, message } = resolveErrorStatus(error);
      ApiResponse.error(res, message, status);
    }
  }

  public static async listMessages(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        ApiResponse.error(res, "User not authenticated", 401, "Unauthorized");
        return;
      }

      const messages = await ConversationService.listMessages(
        req.params.id as string,
        userId,
        req.query as unknown as MessageListQuery,
      );
      ApiResponse.success(res, messages, 200);
    } catch (error) {
      logger.error("Error listing messages", { error });
      const { status, message } = resolveErrorStatus(error);
      ApiResponse.error(res, message, status);
    }
  }

  public static async getMessage(req: Request, res: Response): Promise<void> {
    try {
      const message = await ConversationService.getMessage(
        req.params.id as string,
        req.params.messageId as string,
        req.user!.id,
      );
      ApiResponse.success(res, message);
    } catch (error) {
      const { status, message, code } = resolveErrorStatus(error);
      ApiResponse.error(res, message, status, code);
    }
  }

  public static async getAttachment(req: Request, res: Response): Promise<void> {
    try {
      const attachment = await ConversationService.getAttachment(
        req.params.id as string,
        req.params.messageId as string,
        req.params.attachmentId as string,
        req.user!.id,
      );
      ApiResponse.success(res, attachment);
    } catch (error) {
      const { status, message, code } = resolveErrorStatus(error);
      ApiResponse.error(res, message, status, code);
    }
  }

  public static async unreadCount(req: Request, res: Response): Promise<void> {
    const count = await ConversationService.getUnreadTotal(req.user!.id);
    ApiResponse.success(res, { count });
  }

  public static async sendMessage(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        ApiResponse.error(res, "User not authenticated", 401, "Unauthorized");
        return;
      }

      await ConversationService.getConversationById(
        req.params.id as string,
        userId,
      );

      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      const uploaded = await Promise.all(
        files.map(async (file) => ({
          file,
          result: await uploadOnCloudinary(file.path, "handigo/messages"),
        })),
      );

      if (uploaded.some(({ result }) => result === null)) {
        throw new Error("One or more attachments could not be uploaded");
      }

      const message = await ConversationService.createMessage(
        req.params.id as string,
        userId,
        {
          ...req.body,
          attachments: uploaded.map(({ file, result }) => ({
            url: result!.secure_url,
            publicId: result!.public_id,
            name: file.originalname,
            mimeType: file.mimetype,
            size: file.size,
          })),
        },
      );
      ApiResponse.success(res, message, 201);
    } catch (error) {
      logger.error("Error sending message", { error });
      const { status, message: msg } = resolveErrorStatus(error);
      ApiResponse.error(res, msg, status);
    }
  }

  public static async markAsRead(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        ApiResponse.error(res, "User not authenticated", 401, "Unauthorized");
        return;
      }

      const result = await ConversationService.markAsRead(req.params.id as string, userId);
      ApiResponse.success(res, result, 200);
    } catch (error) {
      logger.error("Error marking conversation as read", { error });
      const { status, message } = resolveErrorStatus(error);
      ApiResponse.error(res, message, status);
    }
  }

  public static async markAsUnread(req: Request, res: Response): Promise<void> {
    try {
      ApiResponse.success(
        res,
        await ConversationService.markAsUnread(req.params.id as string, req.user!.id),
      );
    } catch (error) {
      const { status, message, code } = resolveErrorStatus(error);
      ApiResponse.error(res, message, status, code);
    }
  }

  public static async pin(req: Request, res: Response): Promise<void> {
    try {
      ApiResponse.success(res, await ConversationService.pin(req.params.id as string, req.user!.id));
    } catch (error) {
      const { status, message, code } = resolveErrorStatus(error);
      ApiResponse.error(res, message, status, code);
    }
  }

  public static async unpin(req: Request, res: Response): Promise<void> {
    try {
      ApiResponse.success(res, await ConversationService.unpin(req.params.id as string, req.user!.id));
    } catch (error) {
      const { status, message, code } = resolveErrorStatus(error);
      ApiResponse.error(res, message, status, code);
    }
  }

  public static async remove(req: Request, res: Response): Promise<void> {
    try {
      ApiResponse.success(res, await ConversationService.clearForUser(req.params.id as string, req.user!.id));
    } catch (error) {
      const { status, message, code } = resolveErrorStatus(error);
      ApiResponse.error(res, message, status, code);
    }
  }
}
