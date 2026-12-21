import { Router } from "express";
import { ContractController } from "../controllers/contract.controller";
import { authenticate } from "../middlewares/authenticate";
import { requireRole } from "../middlewares/requireRole";
import { validateParams } from "../middlewares/validate";
import { contractServiceRequestIdSchema } from "validations";
const router = Router();

// Static routes FIRST, before any "/:serviceRequestId" route
router.get(
  "/customer",
  authenticate,
  requireRole("CUSTOMER"),
  ContractController.getContractsForCustomer,
);

router.get(
  "/technicians",
  authenticate,
  requireRole("TECHNICIAN"),
  ContractController.getContractsForTechnician,
);

// Param route AFTER the static ones
router.get(
  "/:serviceRequestId",
  authenticate,
  requireRole("CUSTOMER", "TECHNICIAN", "ADMIN"),
  validateParams(contractServiceRequestIdSchema),
  ContractController.get,
);

router.post(
  "/:serviceRequestId/request-completion",
  authenticate,
  requireRole("TECHNICIAN"),
  validateParams(contractServiceRequestIdSchema),
  ContractController.requestCompletion,
);

router.post(
  "/:serviceRequestId/confirm-completion",
  authenticate,
  requireRole("CUSTOMER"),
  validateParams(contractServiceRequestIdSchema),
  ContractController.confirmCompletion,
);

router.post(
  "/:serviceRequestId/reject-completion",
  authenticate,
  requireRole("CUSTOMER"),
  validateParams(contractServiceRequestIdSchema),
  ContractController.rejectCompletion,
);

export { router as ContractRouter };
