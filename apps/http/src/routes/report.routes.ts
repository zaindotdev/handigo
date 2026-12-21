import { Router } from "express";
import {
  createReportSchema,
  reportIdSchema,
  reportListSchema,
  reviewReportSchema,
} from "validations";
import { ReportController } from "../controllers/report.controller";
import { authenticate } from "../middlewares/authenticate";
import { requireRole } from "../middlewares/requireRole";
import { validate, validateParams } from "../middlewares/validate";

const router = Router();

router.post("/", authenticate, validate(createReportSchema), ReportController.create);
router.get("/mine", authenticate, validate(reportListSchema), ReportController.mine);
router.get(
  "/admin",
  authenticate,
  requireRole("ADMIN"),
  validate(reportListSchema),
  ReportController.adminList,
);
router.patch(
  "/admin/:id",
  authenticate,
  requireRole("ADMIN"),
  validateParams(reportIdSchema),
  validate(reviewReportSchema),
  ReportController.review,
);

export { router as ReportRouter };
