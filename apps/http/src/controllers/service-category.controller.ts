import type { Request, Response } from "express";
import { ZodError } from "zod";
import { ServiceCategoryService } from "../services/service-category.service";
import { appLogger as logger } from "logger";
import { ApiResponse } from "../utils/response";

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
      case "Service category not found":
        return { status: 404, message: error.message };
      default:
        return { status: 500, message: "Internal Server Error" };
    }
  }

  return { status: 500, message: "Internal Server Error" };
}

export class ServiceCategoryController {
  public static async getAll(req: Request, res: Response) {
    try {
      const categories = await ServiceCategoryService.getAllServiceCategories();
      return ApiResponse.success(res, categories);
    } catch (error) {
      logger.error("Error fetching service categories", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status);
    }
  }

  public static async getById(req: Request, res: Response) {
    try {
      const { id } = req.params;
      if (!id || typeof id !== "string") {
        return ApiResponse.error(
          res,
          "Service category id is required",
          400,
          "Bad Request",
        );
      }

      const category = await ServiceCategoryService.getServiceCategoryById(id);
      return ApiResponse.success(res, category);
    } catch (error) {
      logger.error("Error fetching service category", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status);
    }
  }

  public static async create(req: Request, res: Response) {
    try {
      const category = await ServiceCategoryService.createServiceCategory(
        req.body,
      );
      return ApiResponse.success(res, category, 201);
    } catch (error) {
      logger.error("Error creating service category", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status);
    }
  }

  public static async update(req: Request, res: Response) {
    try {
      const { id } = req.params;
      if (!id || typeof id !== "string") {
        return ApiResponse.error(
          res,
          "Service category id is required",
          400,
          "Bad Request",
        );
      }

      const category = await ServiceCategoryService.updateServiceCategory(
        id,
        req.body,
      );
      return ApiResponse.success(res, category);
    } catch (error) {
      logger.error("Error updating service category", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status);
    }
  }

  public static async delete(req: Request, res: Response) {
    try {
      const { id } = req.params;
      if (!id || typeof id !== "string") {
        return ApiResponse.error(
          res,
          "Service category id is required",
          400,
          "Bad Request",
        );
      }

      await ServiceCategoryService.deleteServiceCategory(id);
      return ApiResponse.success(
        res,
        { message: "Service category deleted successfully" },
        200,
      );
    } catch (error) {
      logger.error("Error deleting service category", { error });
      const { status, message } = resolveErrorStatus(error);
      return ApiResponse.error(res, message, status);
    }
  }
}