import type { Request, Response } from "express";
import { DisputeService, type DisputeActor } from "../services/dispute.service";
import { ApiResponse } from "../utils/response";

const actor = (req: Request): DisputeActor => ({
  id: req.user!.id,
  role: req.user!.role,
});

export class DisputeController {
  static async create(req: Request, res: Response) {
    const dispute = await DisputeService.create(actor(req), req.body);
    return ApiResponse.created(res, dispute);
  }

  static async list(req: Request, res: Response) {
    const disputes = await DisputeService.listForActor(actor(req), req.query as never);
    return ApiResponse.success(res, disputes);
  }

  static async get(req: Request, res: Response) {
    const dispute = await DisputeService.get(req.params.id as string, actor(req));
    return ApiResponse.success(res, dispute);
  }

  static async cancel(req: Request, res: Response) {
    const dispute = await DisputeService.cancel(req.params.id as string, actor(req));
    return ApiResponse.success(res, dispute);
  }
}
