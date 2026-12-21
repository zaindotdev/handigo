import type { Request, Response } from "express";
import { ZodError } from "zod";
import { CustomerProfileService } from "../services/customer-profile.service";
import { appLogger as logger } from "logger";
import { ApiResponse } from "../utils/response";

function resolveErrorStatus(error: unknown): { status: number; message: string } {
  if (error instanceof ZodError) {
    return { status: 400, message: error.issues.map((i) => i.message).join(", ") };
  }

  if (error instanceof Error) {
    switch (error.message) {
      case "Customer profile already exists for this user":
        return { status: 409, message: error.message };
      case "Customer profile not found":
        return { status: 404, message: error.message };
      case "Cannot delete profile while you have active service requests":
        return { status: 409, message: error.message };
      default:
        if (error.message.startsWith("Cannot create address:")) {
          return { status: 400, message: error.message };
        }
        return { status: 500, message: "Internal Server Error" };
    }
  }

  return { status: 500, message: "Internal Server Error" };
}

export class CustomerProfileController {
  static async get(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
      return ApiResponse.error(res, "User not authenticated", 401, "Unauthorized");
    }

    try {
      const profile = await CustomerProfileService.getCustomerProfile(userId);
      if (!profile) {
        return ApiResponse.error(res, "Customer profile not found", 404, "Not Found");
      }
      return ApiResponse.success(res, profile);
    } catch (error) {
      logger.error("Error in get customer profile controller:", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status, "Fetch Profile Failed", error);
    }
  }

  static async create(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
      return ApiResponse.error(res, "User not authenticated", 401, "Unauthorized");
    }

    try {
      const profile = await CustomerProfileService.createCustomerProfile(userId, req.body);
      return ApiResponse.success(res, profile, 201);
    } catch (error) {
      logger.error("Error in create customer profile controller:", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status, "Create Profile Failed", error);
    }
  }

  static async update(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
      return ApiResponse.error(res, "User not authenticated", 401, "Unauthorized");
    }

    try {
      const profile = await CustomerProfileService.updateCustomerProfile(userId, req.body);
      return ApiResponse.success(res, profile);
    } catch (error) {
      logger.error("Error in update customer profile controller:", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status, "Update Profile Failed", error);
    }
  }

  static async delete(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
      return ApiResponse.error(res, "User not authenticated", 401, "Unauthorized");
    }

    try {
      await CustomerProfileService.deleteCustomerProfile(userId);
      return ApiResponse.success(res, { message: "Customer profile deleted successfully" }, 200);
    } catch (error) {
      logger.error("Error in delete customer profile controller:", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status, "Delete Profile Failed", error);
    }
  }
}
