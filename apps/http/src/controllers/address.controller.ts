import type { Request, Response } from "express";
import { ZodError } from "zod";
import { AddressService } from "../services/address.service";
import { ApiResponse } from "../utils/response";
import { appLogger as logger } from "logger";

function handleError(res: Response, error: unknown) {
  logger.error("Address request failed", { error });
  if (error instanceof ZodError) {
    return ApiResponse.badRequest(
      res,
      error.issues.map((issue) => issue.message).join(", "),
    );
  }
  if (error instanceof Error && error.message === "Address not found") {
    return ApiResponse.notFound(res, error.message);
  }
  if (
    error instanceof Error &&
    error.message === "Primary address cannot be removed"
  ) {
    return ApiResponse.conflict(res, error.message);
  }
  return ApiResponse.internal(res);
}

export class AddressController {
  static async list(req: Request, res: Response) {
    try {
      return ApiResponse.success(res, await AddressService.list(req.user!.id));
    } catch (error) {
      return handleError(res, error);
    }
  }

  static async create(req: Request, res: Response) {
    try {
      return ApiResponse.created(
        res,
        await AddressService.create(req.user!.id, req.body),
      );
    } catch (error) {
      return handleError(res, error);
    }
  }

  static async update(req: Request, res: Response) {
    try {
      return ApiResponse.success(
        res,
        await AddressService.update(
          req.user!.id,
          req.params.id as string,
          req.body,
        ),
      );
    } catch (error) {
      return handleError(res, error);
    }
  }

  static async remove(req: Request, res: Response) {
    try {
      await AddressService.remove(req.user!.id, req.params.id as string);
      return ApiResponse.success(res, { message: "Address removed" });
    } catch (error) {
      return handleError(res, error);
    }
  }
}
