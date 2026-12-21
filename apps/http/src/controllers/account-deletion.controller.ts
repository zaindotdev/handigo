import type { Request, Response } from "express";
import { AccountDeletionService } from "../services/account-deletion.service";
import { ApiResponse } from "../utils/response";

export class AccountDeletionController {
  static async get(req: Request, res: Response) {
    return ApiResponse.success(res, await AccountDeletionService.get(req.user!.id));
  }

  static async request(req: Request, res: Response) {
    return ApiResponse.created(
      res,
      await AccountDeletionService.request(req.user!.id, req.body),
    );
  }

  static async cancel(req: Request, res: Response) {
    return ApiResponse.success(res, await AccountDeletionService.cancel(req.user!.id));
  }
}
