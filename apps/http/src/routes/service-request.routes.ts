import { Router } from "express";
import { ServiceRequestController } from "../controllers/service-request.controller";
import { authenticate } from "../middlewares/authenticate";
import { validate, validateParams } from "../middlewares/validate";
import { requireRole } from "../middlewares/requireRole";
import {
  normalizeServiceRequestMultipart,
  uploadServiceRequestImages,
} from "../middlewares/upload";
import {
  createServiceRequestSchema,
  updateServiceRequestSchema,
  serviceRequestIdSchema,
  serviceRequestListSchema,
  nearbyServiceRequestSchema,
} from "validations";

const router = Router();

// IMPORTANT: /nearby must be registered before /:id — Express matches routes
// in registration order, and /:id would otherwise swallow "/nearby" as an
// id param, failing UUID validation instead of ever reaching listNearby.
router.get(
  "/nearby",
  authenticate,
  requireRole("TECHNICIAN"),
  validate(nearbyServiceRequestSchema),
  ServiceRequestController.listNearby,
);

router.get(
  "/",
  authenticate,
  validate(serviceRequestListSchema),
  ServiceRequestController.list,
);

router.post(
  "/",
  authenticate,
  requireRole("CUSTOMER"),
  uploadServiceRequestImages,
  normalizeServiceRequestMultipart,
  validate(createServiceRequestSchema),
  ServiceRequestController.create,
);

router.get(
  "/:id",
  authenticate,
  validateParams(serviceRequestIdSchema),
  ServiceRequestController.getById,
);

router.put(
  "/:id",
  authenticate,
  requireRole("CUSTOMER"),
  validateParams(serviceRequestIdSchema),
  validate(updateServiceRequestSchema),
  ServiceRequestController.update,
);

router.delete(
  "/:id",
  authenticate,
  requireRole("CUSTOMER"),
  validateParams(serviceRequestIdSchema),
  ServiceRequestController.delete,
);

export { router as ServiceRequestRouter };
