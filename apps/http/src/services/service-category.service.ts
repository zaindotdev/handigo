import {
  createServiceCategorySchema,
  updateServiceCategorySchema,
  type CreateServiceCategoryInput,
  type UpdateServiceCategoryInput,
} from "validations";
import { prisma } from "@handigo/db";
import { appLogger as logger } from "logger";
import { isNotFoundError } from "../utils/errors/prisma";
import { cached, invalidateCache } from "./cache/cache.service";

export class ServiceCategoryService {
  public static async getAllServiceCategories() {
    try {
      return await cached("categories:all", 3600, () =>
        prisma.serviceCategory.findMany({ orderBy: { name: "asc" } }),
      );
    } catch (error) {
      logger.error("Error fetching service categories", { error });
      throw error;
    }
  }

  public static async getServiceCategoryById(id: string) {
    try {
      const category = await prisma.serviceCategory.findUnique({
        where: { id },
      });

      if (!category) {
        throw new Error("Service category not found");
      }

      return category;
    } catch (error) {
      logger.error("Error fetching service category", { id, error });
      throw error;
    }
  }

  public static async createServiceCategory(
    categoryData: CreateServiceCategoryInput,
  ) {
    try {
      const data = createServiceCategorySchema.parse(categoryData);

      const result = await prisma.serviceCategory.create({
        data,
      });
      await invalidateCache("categories:all");
      return result;
    } catch (error) {
      logger.error("Error creating service category", { error });
      throw error;
    }
  }

  public static async updateServiceCategory(
    id: string,
    categoryData: UpdateServiceCategoryInput,
  ) {
    try {
      const data = updateServiceCategorySchema.parse(categoryData);

      const existingCategory = await prisma.serviceCategory.findUnique({
        where: { id },
      });
      if (!existingCategory) {
        throw new Error("Service category not found");
      }

      const result = await prisma.serviceCategory.update({
        where: { id },
        data,
      });
      await invalidateCache("categories:all");
      return result;
    } catch (error) {
      if (isNotFoundError(error)) {
        throw new Error("Service category not found");
      }
      logger.error("Error updating service category", { id, error });
      throw error;
    }
  }

  public static async deleteServiceCategory(id: string) {
    try {
      await prisma.serviceCategory.delete({ where: { id } });
      await invalidateCache("categories:all");
    } catch (error) {
      if (isNotFoundError(error)) {
        throw new Error("Service category not found");
      }
      logger.error("Error deleting service category", { id, error });
      throw error;
    }
  }
}