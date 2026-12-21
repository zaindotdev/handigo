import type { Request, Response } from "express";
import { ZodError } from "zod";
import {
  TechnicianProfileService,
  type TechnicianSearchFilters,
} from "../services/technician-profile.service";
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
      case "Technician profile already exists for this user":
        return { status: 409, message: error.message };
      case "Technician profile not found":
        return { status: 404, message: error.message };
      case "Cannot delete profile with accepted bids or active jobs":
        return { status: 409, message: error.message };
      default:
        return { status: 500, message: "Internal Server Error" };
    }
  }

  return { status: 500, message: "Internal Server Error" };
}

export class TechnicianProfileController {
  public static async get(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return ApiResponse.error(
          res,
          "User not authenticated",
          401,
          "Unauthorized",
        );
      }

      const profile =
        await TechnicianProfileService.getTechnicianProfile(userId);
      return ApiResponse.success(res, profile);
    } catch (error) {
      logger.error("Error fetching technician profile", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status);
    }
  }

  public static async create(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return ApiResponse.error(
          res,
          "User not authenticated",
          401,
          "Unauthorized",
        );
      }

      const profile = await TechnicianProfileService.createTechnicianProfile(
        userId,
        req.body,
      );
      return ApiResponse.success(res, profile, 201);
    } catch (error) {
      logger.error("Error creating technician profile", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status);
    }
  }

  public static async update(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return ApiResponse.error(
          res,
          "User not authenticated",
          401,
          "Unauthorized",
        );
      }

      const profile = await TechnicianProfileService.updateTechnicianProfile(
        userId,
        req.body,
      );
      return ApiResponse.success(res, profile);
    } catch (error) {
      logger.error("Error updating technician profile", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status);
    }
  }

  public static async delete(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return ApiResponse.error(
          res,
          "User not authenticated",
          401,
          "Unauthorized",
        );
      }

      await TechnicianProfileService.deleteTechnicianProfile(userId);
      return ApiResponse.success(
        res,
        { message: "Technician profile deleted successfully" },
        200,
      );
    } catch (error) {
      logger.error("Error deleting technician profile", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status);
    }
  }

  public static async search(req: Request, res: Response) {
    try {
      const {
        available,
        minExperience,
        maxExperience,
        serviceCategoryId,
        latitude,
        longitude,
        radiusKm,
      } = req.query;

      const filters: TechnicianSearchFilters = {};

      if (available !== undefined) filters.available = available === "true";
      if (minExperience !== undefined)
        filters.minExperience = Number(minExperience);
      if (maxExperience !== undefined)
        filters.maxExperience = Number(maxExperience);
      if (serviceCategoryId !== undefined)
        filters.serviceCategoryId = String(serviceCategoryId);

      const hasAnyGeoParam =
        latitude !== undefined ||
        longitude !== undefined ||
        radiusKm !== undefined;
      const hasAllGeoParams =
        latitude !== undefined &&
        longitude !== undefined &&
        radiusKm !== undefined;

      if (hasAnyGeoParam && !hasAllGeoParams) {
        return ApiResponse.error(
          res,
          "latitude, longitude, and radiusKm must all be provided together",
          400,
          "Bad Request",
        );
      }

      if (hasAllGeoParams) {
        const lat = Number(latitude);
        const lng = Number(longitude);
        const radius = Number(radiusKm);

        if (isNaN(lat) || isNaN(lng) || isNaN(radius)) {
          return ApiResponse.error(
            res,
            "latitude, longitude, and radiusKm must be valid numbers",
            400,
            "Bad Request",
          );
        }

        filters.latitude = lat;
        filters.longitude = lng;
        filters.radiusKm = radius;
      }

      const profiles =
        await TechnicianProfileService.searchTechnicianProfiles(filters);
      return ApiResponse.success(res, profiles);
    } catch (error) {
      logger.error("Error searching technician profiles", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status);
    }
  }

  // Verification
  public static async submitVerification(req: Request, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return ApiResponse.error(
          res,
          "User not authenticated",
          401,
          "Unauthorized",
        );
      }

      const files = req.files as Express.Multer.File[] | undefined;
      if (!files || files.length === 0) {
        return ApiResponse.error(
          res,
          "At least one document is required",
          400,
          "Bad Request",
        );
      }

      const results = await Promise.all(
        files.map((file) => uploadOnCloudinary(file.path)),
      );

      const documentUrls = results
        .filter((r): r is NonNullable<typeof r> => r !== null)
        .map((r) => r.secure_url);

      if (documentUrls.length === 0) {
        return ApiResponse.error(
          res,
          "All document uploads failed",
          500,
          "Internal Server Error",
        );
      }

      const verification = await TechnicianProfileService.submitVerification(
        userId,
        documentUrls,
      );
      return ApiResponse.success(res, verification, 201);
    } catch (error) {
      logger.error("Error submitting technician verification", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status);
    }
  }

  // ADMIN ONLY
  public static async reviewVerification(req: Request, res: Response) {
    try {
      const reviewedById = req.user?.id;
      if (!reviewedById) {
        return ApiResponse.error(
          res,
          "User not authenticated",
          401,
          "Unauthorized",
        );
      }

      const { userId } = req.params; // technician's userId, not the admin's
      const { action, reason } = req.body;

      if (!userId || typeof userId !== "string") {
        return ApiResponse.error(
          res,
          "Technician userId is required",
          400,
          "Bad Request",
        );
      }

      if (!["approve", "reject"].includes(action)) {
        return ApiResponse.error(
          res,
          "Invalid action. Must be 'approve' or 'reject'.",
          400,
          "Bad Request",
        );
      }

      const status = action === "approve" ? "APPROVED" : "REJECTED";

      const verification = await TechnicianProfileService.reviewVerification(
        userId,
        reviewedById,
        status,
        reason,
      );
      return ApiResponse.success(res, verification);
    } catch (error) {
      logger.error("Error reviewing technician verification", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status);
    }
  }
}
