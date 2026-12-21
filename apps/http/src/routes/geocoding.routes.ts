import { Router } from "express";
import { reverseGeocodeSchema } from "validations";
import { GeocodingController } from "../controllers/geocoding.controller";
import { authenticate } from "../middlewares/authenticate";
import { validate } from "../middlewares/validate";

const router = Router();

router.get(
  "/reverse",
  authenticate,
  validate(reverseGeocodeSchema),
  GeocodingController.reverse,
);

export { router as GeocodingRouter };
