import { Router } from "express";
import { CustomerProfileController } from "../controllers/customer-profile.controller";
import { authenticate } from "../middlewares/authenticate";
import { requireRole } from "../middlewares/requireRole";
import {
  createCustomerProfileSchema,
  updateCustomerProfileSchema,
} from "validations";
import { validate } from "../middlewares/validate";

const router = Router();

router.get(
  "/",
  authenticate,
  requireRole("CUSTOMER"),
  CustomerProfileController.get,
);
router.post(
  "/",
  authenticate,
  requireRole("CUSTOMER"),
  validate(createCustomerProfileSchema),
  CustomerProfileController.create,
);
router.put(
  "/",
  authenticate,
  requireRole("CUSTOMER"),
  validate(updateCustomerProfileSchema),
  CustomerProfileController.update,
);
router.delete(
  "/",
  authenticate,
  requireRole("CUSTOMER"),
  CustomerProfileController.delete,
);

export { router as CustomerProfileRouter };
