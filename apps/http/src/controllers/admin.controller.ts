import type { Request, Response } from "express";
import { AdminService } from "../services/admin.service";
import { DisputeService } from "../services/dispute.service";
import { ApiResponse } from "../utils/response";

export class AdminController {
  static async dashboard(_req: Request, res: Response) {
    return ApiResponse.success(res, await AdminService.dashboard());
  }

  static async listUsers(req: Request, res: Response) {
    return ApiResponse.success(
      res,
      await AdminService.listUsers(req.query as never),
    );
  }

  static async updateUserStatus(req: Request, res: Response) {
    const user = await AdminService.updateUserStatus(
      req.params.id as string,
      req.user!.id,
      req.body.status,
    );
    return ApiResponse.success(res, user);
  }

  static async getUser(req: Request, res: Response) {
    return ApiResponse.success(
      res,
      await AdminService.getUser(req.params.id as string),
    );
  }

  static async listVerifications(req: Request, res: Response) {
    return ApiResponse.success(
      res,
      await AdminService.listVerifications(req.query as never),
    );
  }

  static async reviewVerification(req: Request, res: Response) {
    const verification = await AdminService.reviewVerification(
      req.params.id as string,
      req.user!.id,
      req.body.status,
      req.body.reason,
    );
    return ApiResponse.success(res, verification);
  }

  static async listDisputes(req: Request, res: Response) {
    return ApiResponse.success(
      res,
      await DisputeService.listForActor(
        { id: req.user!.id, role: "ADMIN" },
        req.query as never,
      ),
    );
  }

  static async getDispute(req: Request, res: Response) {
    return ApiResponse.success(
      res,
      await DisputeService.get(req.params.id as string, {
        id: req.user!.id,
        role: "ADMIN",
      }),
    );
  }

  static async reviewDispute(req: Request, res: Response) {
    return ApiResponse.success(
      res,
      await DisputeService.review(req.params.id as string, req.user!.id),
    );
  }

  static async resolveDispute(req: Request, res: Response) {
    return ApiResponse.success(
      res,
      await DisputeService.resolve(
        req.params.id as string,
        req.user!.id,
        req.body,
      ),
    );
  }
}
