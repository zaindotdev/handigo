import { Router } from "express";
import { createRatingSchema, ratingServiceRequestIdSchema } from "validations";
import { RatingController } from "../controllers/rating.controller";
import { authenticate } from "../middlewares/authenticate";
import { requireRole } from "../middlewares/requireRole";
import { validate, validateParams } from "../middlewares/validate";

const router = Router();

router.post(
  "/",
  authenticate,
  requireRole("CUSTOMER"),
  validate(createRatingSchema),
  RatingController.create,
);

router.get(
  "/service-requests/:serviceRequestId",
  authenticate,
  requireRole("CUSTOMER", "TECHNICIAN", "ADMIN"),
  validateParams(ratingServiceRequestIdSchema),
  RatingController.getByServiceRequest,
);

export { router as RatingRouter };
