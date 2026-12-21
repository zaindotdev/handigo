import { Router } from "express";
import { createDisputeSchema, disputeIdSchema, disputeListSchema } from "validations";
import { DisputeController } from "../controllers/dispute.controller";
import { authenticate } from "../middlewares/authenticate";
import { requireRole } from "../middlewares/requireRole";
import { validate, validateParams } from "../middlewares/validate";

const router = Router();

router.use(authenticate, requireRole("CUSTOMER", "TECHNICIAN"));
router.get("/", validate(disputeListSchema), DisputeController.list);
router.post("/", validate(createDisputeSchema), DisputeController.create);
router.get("/:id", validateParams(disputeIdSchema), DisputeController.get);
router.patch("/:id/cancel", validateParams(disputeIdSchema), DisputeController.cancel);

export { router as DisputeRouter };
