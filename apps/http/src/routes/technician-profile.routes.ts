// technician-profile.routes.ts
import { Router } from "express";
import { TechnicianProfileController } from "../controllers/technician-profile.controller";
import { authenticate } from "../middlewares/authenticate";
import { requireRole } from "../middlewares/requireRole";
import { validate } from "../middlewares/validate";
import { upload } from "../middlewares/upload";
import { createTechnicianProfileSchema, updateTechnicianProfileSchema } from "validations";

const router = Router();

router.get("/search", authenticate, requireRole("CUSTOMER"), TechnicianProfileController.search);

router.get("/:id", authenticate, requireRole("CUSTOMER"), TechnicianProfileController.getPublic);

router.get("/", authenticate, requireRole("TECHNICIAN"), TechnicianProfileController.get);

router.post(
  "/",
  authenticate,
  requireRole("TECHNICIAN"),
  validate(createTechnicianProfileSchema),
  TechnicianProfileController.create,
);

router.put(
  "/",
  authenticate,
  requireRole("TECHNICIAN"),
  validate(updateTechnicianProfileSchema),
  TechnicianProfileController.update,
);

router.delete("/", authenticate, requireRole("TECHNICIAN"), TechnicianProfileController.delete);

// registered before "/" collision risk isn't an issue here since these
// are their own subpaths, but kept near the top for visibility
router.post(
  "/verify",
  authenticate,
  requireRole("TECHNICIAN"),
  upload.array("documents", 10),
  TechnicianProfileController.submitVerification,
);

router.patch(
  "/verify/:userId/review",
  authenticate,
  requireRole("ADMIN"),
  TechnicianProfileController.reviewVerification,
);

export { router as TechnicianProfileRouter };
