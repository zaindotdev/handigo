import { Router } from "express";
import {
  createUserAddressSchema,
  userAddressIdSchema,
  updateUserAddressSchema,
} from "validations";
import { AddressController } from "../controllers/address.controller";
import { authenticate } from "../middlewares/authenticate";
import { validate, validateParams } from "../middlewares/validate";

const router = Router();

router.use(authenticate);
router.get("/", AddressController.list);
router.post("/", validate(createUserAddressSchema), AddressController.create);
router.put(
  "/:id",
  validateParams(userAddressIdSchema),
  validate(updateUserAddressSchema),
  AddressController.update,
);
router.delete(
  "/:id",
  validateParams(userAddressIdSchema),
  AddressController.remove,
);

export { router as AddressRouter };
