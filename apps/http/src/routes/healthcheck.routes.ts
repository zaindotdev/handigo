import { healthcheck, readiness } from "../controllers/healthcheck.controller";
import { Router } from "express";

const router = Router();

router.get("/healthz", healthcheck);
router.get("/readyz", readiness);

export { router as HealthcheckRouter };
