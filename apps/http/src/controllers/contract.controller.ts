import type { Request, Response } from "express";
import { appLogger as logger } from "logger";
import {
  ContractService,
  type ContractActor,
} from "../services/contract.service";
import { ApiResponse } from "../utils/response";

function actor(req: Request): ContractActor {
  return { id: req.user!.id, role: req.user!.role };
}

function errorResponse(res: Response, error: unknown) {
  const message =
    error instanceof Error ? error.message : "Internal Server Error";
  const status =
    message === "Contract not found"
      ? 404
      : message.includes("permission") || message.startsWith("Only the")
        ? 403
        : message === "Internal Server Error"
          ? 500
          : 409;
  ApiResponse.error(res, message, status);
}

export class ContractController {
  public static async get(req: Request, res: Response) {
    try {
      const contract = await ContractService.getByServiceRequest(
        req.params.serviceRequestId as string,
        actor(req),
      );
      return ApiResponse.success(res, contract, 200);
    } catch (error) {
      logger.error("Error fetching contract", { error });
      return errorResponse(res, error);
    }
  }

  public static async requestCompletion(req: Request, res: Response) {
    try {
      const contract = await ContractService.requestCompletion(
        req.params.serviceRequestId as string,
        req.user!.id,
      );
      return ApiResponse.success(res, contract, 200);
    } catch (error) {
      logger.error("Error requesting job completion", { error });
      return errorResponse(res, error);
    }
  }

  public static async confirmCompletion(req: Request, res: Response) {
    try {
      const contract = await ContractService.confirmCompletion(
        req.params.serviceRequestId as string,
        req.user!.id,
      );
      return ApiResponse.success(res, contract, 200);
    } catch (error) {
      logger.error("Error confirming job completion", { error });
      return errorResponse(res, error);
    }
  }

  public static async rejectCompletion(req: Request, res: Response) {
    try {
      const contract = await ContractService.rejectCompletion(
        req.params.serviceRequestId as string,
        req.user!.id,
      );
      return ApiResponse.success(res, contract, 200);
    } catch (error) {
      logger.error("Error rejecting job completion", { error });
      return errorResponse(res, error);
    }
  }

  public static async getContractsForCustomer(req: Request, res: Response) {
    try {
      const contracts = await ContractService.getContractsForCustomer(
        req.user!.id,
      );
      return ApiResponse.success(res, contracts, 200);
    } catch (error) {
      logger.error("Error fetching contracts for customer", { error });
      return errorResponse(res, error);
    }
  }

  public static async getContractsForTechnician(req: Request, res: Response) {
    try {
      const contracts = await ContractService.getContractsForTechnician(
        req.user!.id,
      );
      return ApiResponse.success(res, contracts, 200);
    } catch (error) {
      logger.error("Error fetching contracts for technician", { error });
      return errorResponse(res, error);
    }
  }
}
