import {
  ServiceRequestService,
  type RequestActor,
} from "../services/service-request.service";
import { prisma } from "@handigo/db";
import type { Request, Response } from "express";
import { ZodError } from "zod";
import { appLogger as logger } from "logger";
import { ApiResponse } from "../utils/response";
import { uploadOnCloudinary } from "../utils/cloudinary";

function resolveErrorStatus(error: unknown): {
  status: number;
  message: string;
} {
  if (error instanceof ZodError) {
    return {
      status: 400,
      message: error.issues.map((i) => i.message).join(", "),
    };
  }

  if (error instanceof Error) {
    switch (error.message) {
      case "Service request not found":
      case "Customer profile not found":
        return { status: 404, message: error.message };
      case "You do not have permission to update this service request":
      case "You do not have permission to delete this service request":
      case "You do not have permission to view this service request":
        return { status: 403, message: error.message };
      case "Service request can only be edited while it is pending":
      case "Service request can only be deleted while it is pending":
      case "Invalid service category":
        return { status: 400, message: error.message };
      default:
        return { status: 500, message: "Internal Server Error" };
    }
  }

  return { status: 500, message: "Internal Server Error" };
}

async function resolveCustomerProfileId(userId: string): Promise<string> {
  const profile = await prisma.customerProfile.findUnique({
    where: { userId },
    select: { id: true },
  });

  if (!profile) {
    throw new Error("Customer profile not found");
  }

  return profile.id;
}

// req.user's shape comes from your authenticate middleware — adjust if the
// role field or id field is named differently on your RequestUser type.
function toRequestActor(req: Request): RequestActor {
  return { id: req.user!.id, role: req.user!.role as RequestActor["role"] };
}

export class ServiceRequestController {
  public static async create(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        ApiResponse.error(res, "User not authenticated", 401, "Unauthorized");
        return;
      }

      const customerProfileId = await resolveCustomerProfileId(userId);
      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      const uploadedImages = await Promise.all(
        files.map(async (file) => {
          const result = await uploadOnCloudinary(
            file.path,
            "handigo/service-requests",
          );
          if (!result) {
            throw new Error("Service request image upload failed");
          }
          return result.secure_url;
        }),
      );
      const serviceRequest = await ServiceRequestService.createServiceRequest(
        customerProfileId,
        {
          ...req.body,
          imageUrls: [
            ...(Array.isArray(req.body.imageUrls) ? req.body.imageUrls : []),
            ...uploadedImages,
          ],
        },
      );

      ApiResponse.success(res, serviceRequest, 201);
    } catch (error) {
      logger.error("Error creating service request", { error });
      const { status, message } = resolveErrorStatus(error);
      ApiResponse.error(res, message, status);
    }
  }

  public static async update(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        ApiResponse.error(res, "User not authenticated", 401, "Unauthorized");
        return;
      }

      const customerProfileId = await resolveCustomerProfileId(userId);
      const serviceRequest = await ServiceRequestService.updateServiceRequest(
        req.params.id as string,
        customerProfileId,
        req.body,
      );

      ApiResponse.success(res, serviceRequest, 200);
    } catch (error) {
      logger.error("Error updating service request", { error });
      const { status, message } = resolveErrorStatus(error);
      ApiResponse.error(res, message, status);
    }
  }

  public static async delete(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        ApiResponse.error(res, "User not authenticated", 401, "Unauthorized");
        return;
      }

      const customerProfileId = await resolveCustomerProfileId(userId);
      await ServiceRequestService.deleteServiceRequest(
        req.params.id as string,
        customerProfileId,
      );

      ApiResponse.success(
        res,
        { message: "Service request deleted successfully" },
        200,
      );
    } catch (error) {
      logger.error("Error deleting service request", { error });
      const { status, message } = resolveErrorStatus(error);
      ApiResponse.error(res, message, status);
    }
  }

  public static async getById(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        ApiResponse.error(res, "User not authenticated", 401, "Unauthorized");
        return;
      }

      const serviceRequest = await ServiceRequestService.getServiceRequestById(
        req.params.id as string,
        toRequestActor(req),
      );

      ApiResponse.success(res, serviceRequest, 200);
    } catch (error) {
      logger.error("Error getting service request by ID", { error });
      const { status, message } = resolveErrorStatus(error);
      ApiResponse.error(res, message, status);
    }
  }

  public static async list(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        ApiResponse.error(res, "User not authenticated", 401, "Unauthorized");
        return;
      }

      const result = await ServiceRequestService.listServiceRequests(
        toRequestActor(req),
        req.query as any, // already parsed/defaulted by the `validate` middleware
      );

      ApiResponse.success(res, result, 200);
    } catch (error) {
      logger.error("Error listing service requests", { error });
      const { status, message } = resolveErrorStatus(error);
      ApiResponse.error(res, message, status);
    }
  }

  public static async listNearby(req: Request, res: Response): Promise<void> {
    try {
      const results = await ServiceRequestService.listNearbyServiceRequests(
        req.user!.id,
        req.query as any,
      );
      ApiResponse.success(res, results, 200);
    } catch (error) {
      logger.error("Error listing nearby service requests", { error });
      const { status, message } = resolveErrorStatus(error);
      ApiResponse.error(res, message, status);
    }
  }
}
