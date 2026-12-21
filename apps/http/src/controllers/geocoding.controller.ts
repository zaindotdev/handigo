import type { Request, Response } from "express";
import type { ReverseGeocodeInput } from "validations";
import { appLogger as logger } from "logger";
import {
  GeocodingError,
  GeocodingService,
} from "../services/geocoding.service";
import { ApiResponse } from "../utils/response";

export class GeocodingController {
  static async reverse(req: Request, res: Response) {
    try {
      return ApiResponse.success(
        res,
        await GeocodingService.reverse(
          req.query as unknown as ReverseGeocodeInput,
        ),
      );
    } catch (error) {
      if (error instanceof GeocodingError) {
        return ApiResponse.error(
          res,
          error.message,
          error.statusCode,
          error.code,
        );
      }
      logger.error("Reverse geocoding failed", { error });
      return ApiResponse.internal(res, "Could not resolve this location");
    }
  }
}
