import { Router } from "express";
import { ServiceCategoryController } from "../controllers/service-category.controller";
import { authenticate } from "../middlewares/authenticate";
import { requireRole } from "../middlewares/requireRole";
import { validate } from "../middlewares/validate";
import {
  createServiceCategorySchema,
  updateServiceCategorySchema,
} from "validations";

const router = Router();

// The catalog is public so the marketing site and registration flow can show
// real categories before a visitor has an account.
router.get("/", ServiceCategoryController.getAll);

router.get("/:id", ServiceCategoryController.getById);

// Write routes — admin only.
router.post(
  "/",
  authenticate,
  requireRole("ADMIN"),
  validate(createServiceCategorySchema),
  ServiceCategoryController.create,
);

router.put(
  "/:id",
  authenticate,
  requireRole("ADMIN"),
  validate(updateServiceCategorySchema),
  ServiceCategoryController.update,
);

router.delete(
  "/:id",
  authenticate,
  requireRole("ADMIN"),
  ServiceCategoryController.delete,
);

export { router as ServiceCategoryRouter };
