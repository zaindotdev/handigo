import { Router } from "express";
import { HealthcheckRouter } from "./healthcheck.routes";
import { AuthRouter } from "./auth.routes";
import { CustomerProfileRouter } from "./customer-profile.routes";
import { TechnicianProfileRouter } from "./technician-profile.routes";
import { ServiceCategoryRouter } from "./service-category.routes";
import { ServiceRequestRouter } from "./service-request.routes";
import { BidRouter } from "./bid.routes";
import { ConversationRouter } from "./conversation.routes";
import { ContractRouter } from "./contract.routes";
import { DisputeRouter } from "./dispute.routes";
import { AdminRouter } from "./admin.routes";
import { AddressRouter } from "./address.routes";
import { GeocodingRouter } from "./geocoding.routes";
import { NotificationRouter } from "./notification.routes";
import { RatingRouter } from "./rating.routes";
import { ReportRouter } from "./report.routes";
import swaggerDocument from "../libs/swagger-output.json";

const router = Router();

const API_PREFIX = process.env.API_PREFIX || "/api/v1";

// API docs: Swagger UI loads from a CDN, only the small spec is served here
router.get(`${API_PREFIX}/docs/openapi.json`, (_req, res) => {
  res.json(swaggerDocument);
});

router.get(`${API_PREFIX}/docs`, (_req, res) => {
  res.type("html").send(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Handigo API Docs</title>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.17.14/swagger-ui.css" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.17.14/swagger-ui-bundle.js"></script>
    <script>
      window.onload = () => {
        window.ui = SwaggerUIBundle({
          url: "${API_PREFIX}/docs/openapi.json",
          dom_id: "#swagger-ui",
        });
      };
    </script>
  </body>
</html>`);
});

router.use(`${API_PREFIX}/healthcheck`, HealthcheckRouter);
router.use(`${API_PREFIX}/auth`, AuthRouter);
router.use(`${API_PREFIX}/customer`, CustomerProfileRouter);
router.use(`${API_PREFIX}/technician`, TechnicianProfileRouter);
router.use(`${API_PREFIX}/service-categories`, ServiceCategoryRouter);
router.use(`${API_PREFIX}/service-requests`, ServiceRequestRouter);
router.use(`${API_PREFIX}/bids`, BidRouter);
router.use(`${API_PREFIX}/conversations`, ConversationRouter);
router.use(`${API_PREFIX}/contracts`, ContractRouter);
router.use(`${API_PREFIX}/disputes`, DisputeRouter);
router.use(`${API_PREFIX}/admin`, AdminRouter);
router.use(`${API_PREFIX}/addresses`, AddressRouter);
router.use(`${API_PREFIX}/geocoding`, GeocodingRouter);
router.use(`${API_PREFIX}/notifications`, NotificationRouter);
router.use(`${API_PREFIX}/ratings`, RatingRouter);
router.use(`${API_PREFIX}/reports`, ReportRouter);
export { router as AppRouter };
