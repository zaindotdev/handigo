import { Router } from "express";
import { BidController } from "../controllers/bid.controller";
import { authenticate } from "../middlewares/authenticate";
import { validate, validateParams } from "../middlewares/validate";
import { requireRole } from "../middlewares/requireRole";
import {
  createBidSchema,
  updateBidSchema,
  bidIdSchema,
  bidListSchema,
} from "validations";

const router = Router();

router.get(
  "/",
  authenticate,
  requireRole("TECHNICIAN", "CUSTOMER"),
  validate(bidListSchema),
  BidController.list,
);

router.get(
  "/:id",
  authenticate,
  validateParams(bidIdSchema),
  BidController.getById,
);

router.post(
  "/:id",
  authenticate,
  requireRole("TECHNICIAN"),
  validateParams(bidIdSchema),
  validate(createBidSchema),
  BidController.create,
);

router.put(
  "/:id",
  authenticate,
  requireRole("TECHNICIAN"),
  validateParams(bidIdSchema),
  validate(updateBidSchema),
  BidController.update,
);

router.delete(
  "/:id",
  authenticate,
  requireRole("TECHNICIAN"),
  validateParams(bidIdSchema),
  BidController.delete,
);

router.post(
  "/:id/accept",
  authenticate,
  requireRole("CUSTOMER"),
  validateParams(bidIdSchema),
  BidController.accept,
);

router.post(
  "/:id/reject",
  authenticate,
  requireRole("CUSTOMER"),
  validateParams(bidIdSchema),
  BidController.reject,
);

export { router as BidRouter };
