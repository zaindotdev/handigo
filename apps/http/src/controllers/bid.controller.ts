import type { Request, Response } from "express";
import { BidService } from "../services/bid.service";
import { appLogger as logger } from "logger";
import { AppError } from "../utils/error-handler";

function errMessage(error: unknown, fallback = "Something went wrong") {
  return error instanceof Error ? error.message : fallback;
}

export class BidController {
  public static async create(req: Request, res: Response) {
    const technicianId = req.user?.id;
    const serviceRequestId = req.params.id;
    const data = req.body;

    if (!technicianId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    if (!serviceRequestId || typeof serviceRequestId !== "string") {
      return res
        .status(400)
        .json({ success: false, message: "Service request ID is required" });
    }

    try {
      const bid = await BidService.createBid(
        technicianId,
        serviceRequestId,
        data,
      );
      return res.status(201).json({ success: true, data: bid });
    } catch (error) {
      logger.error("Error creating bid:", error);
      if (error instanceof AppError) {
        return res.status(error.status).json({
          success: false,
          message: error.message,
          code: error.code,
        });
      }
      return res
        .status(400)
        .json({ success: false, message: errMessage(error) });
    }
  }

  public static async update(req: Request, res: Response) {
    const bidId = req.params.id;
    const technicianId = req.user?.id;
    const data = req.body;

    if (!technicianId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    if (!bidId || typeof bidId !== "string") {
      return res
        .status(400)
        .json({ success: false, message: "Bid ID is required" });
    }

    try {
      const bid = await BidService.updateBid(bidId, technicianId, data);
      return res.status(200).json({ success: true, data: bid });
    } catch (error) {
      logger.error("Error updating bid:", error);
      return res
        .status(400)
        .json({ success: false, message: errMessage(error) });
    }
  }

  public static async reject(req: Request, res: Response) {
    const bidId = req.params.id;
    const customerId = req.user?.id;

    if (!customerId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    if (!bidId || typeof bidId !== "string") {
      return res
        .status(400)
        .json({ success: false, message: "Bid ID is required" });
    }

    try {
      const bid = await BidService.markBidAsRejected(bidId, customerId);
      return res.status(200).json({ success: true, data: bid });
    } catch (error) {
      logger.error("Error rejecting bid:", error);
      return res
        .status(400)
        .json({ success: false, message: errMessage(error) });
    }
  }

  public static async delete(req: Request, res: Response) {
    const bidId = req.params.id;
    const technicianId = req.user?.id;

    if (!technicianId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    if (!bidId || typeof bidId !== "string") {
      return res
        .status(400)
        .json({ success: false, message: "Bid ID is required" });
    }

    try {
      await BidService.deleteBid(bidId, technicianId);
      return res.status(200).json({ success: true, data: null });
    } catch (error) {
      logger.error("Error deleting bid:", error);
      return res
        .status(400)
        .json({ success: false, message: errMessage(error) });
    }
  }

  public static async accept(req: Request, res: Response) {
    const bidId = req.params.id;
    const customerId = req.user?.id;

    if (!customerId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    if (!bidId || typeof bidId !== "string") {
      return res
        .status(400)
        .json({ success: false, message: "Bid ID is required" });
    }

    try {
      const bid = await BidService.acceptBid(bidId, customerId);
      return res.status(200).json({ success: true, data: bid });
    } catch (error) {
      logger.error("Error accepting bid:", error);
      return res
        .status(400)
        .json({ success: false, message: errMessage(error) });
    }
  }

  public static async getById(req: Request, res: Response) {
    const bidId = req.params.id;
    const actor = req.user;

    if (!actor) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    if (!bidId || typeof bidId !== "string") {
      return res
        .status(400)
        .json({ success: false, message: "Bid ID is required" });
    }

    try {
      const bid = await BidService.getBidById(bidId, actor);
      return res.status(200).json({ success: true, data: bid });
    } catch (error) {
      logger.error("Error fetching bid:", error);
      return res
        .status(404)
        .json({ success: false, message: errMessage(error, "Bid not found") });
    }
  }

  public static async list(req: Request, res: Response) {
    const actor = req.user;

    if (!actor) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    try {
      const bids = await BidService.listBids(actor, req.query as any);
      return res.status(200).json({ success: true, data: bids });
    } catch (error) {
      logger.error("Error listing bids:", error);
      return res
        .status(400)
        .json({ success: false, message: errMessage(error) });
    }
  }
}
