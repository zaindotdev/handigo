import type { Request, Response } from "express";
import { ReportService } from "../services/report.service";
import { ApiResponse } from "../utils/response";

const actor = (req: Request) => ({ id: req.user!.id, role: req.user!.role });

export class ReportController {
  static async create(req: Request, res: Response) {
    return ApiResponse.created(res, await ReportService.create(actor(req), req.body));
  }

  static async mine(req: Request, res: Response) {
    return ApiResponse.success(res, await ReportService.listMine(req.user!.id, req.query));
  }

  static async adminList(req: Request, res: Response) {
    return ApiResponse.success(res, await ReportService.listAdmin(req.query));
  }

  static async review(req: Request, res: Response) {
    return ApiResponse.success(
      res,
      await ReportService.review(req.params.id as string, req.user!.id, req.body),
    );
  }
}
