import type { Request, Response } from "express";
import { RatingService, type RatingActor } from "../services/rating.service";
import { ApiResponse } from "../utils/response";

function actor(req: Request): RatingActor {
  return { id: req.user!.id, role: req.user!.role };
}

export class RatingController {
  static async create(req: Request, res: Response) {
    const rating = await RatingService.create(req.user!.id, req.body);
    return ApiResponse.created(res, rating);
  }

  static async getByServiceRequest(req: Request, res: Response) {
    const rating = await RatingService.getByServiceRequest(
      req.params.serviceRequestId as string,
      actor(req),
    );
    return ApiResponse.success(res, rating);
  }
}
