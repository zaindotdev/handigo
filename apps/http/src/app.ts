import express, {
  type ErrorRequestHandler,
  type RequestHandler,
} from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import { errorHandler, notFoundHandler } from "./utils/error-handler";
import { AppRouter } from "./routes";
import { appLogger as logger } from "logger";
import * as Sentry from "@sentry/bun";
import { passport } from "./libs/passport";
import { isSentryEnabled } from "./libs/instruments";

const app = express();

const CORS_ORIGIN = process.env.CORS_ORIGIN;
if (!CORS_ORIGIN) {
  throw new Error(
    "CORS_ORIGIN must be set explicitly when using credentialed cookies",
  );
}

app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(cookieParser());
app.use(passport.initialize());

app.use(
  cors({
    origin: CORS_ORIGIN.split(","),
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization"],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    preflightContinue: false,
    optionsSuccessStatus: 204,
  }),
);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: false,
  }) as unknown as RequestHandler, // Type assertion to satisfy TypeScript
);

app.use((req, res, next) => {
  res.on("finish", () => {
    logger.info(`${req.method} ${req.originalUrl} ${res.statusCode}`);
  });
  next();
});

app.use(AppRouter);

// The Bun SDK captures Express errors through this middleware. Automatic
// Express performance instrumentation is added to production bundles.
if (isSentryEnabled) {
  app.use(Sentry.expressErrorHandler() as unknown as ErrorRequestHandler);
}

// notFoundHandler must come before errorHandler: it handles unmatched
// routes directly, errorHandler only fires on next(err)
app.use(notFoundHandler);
app.use(errorHandler);

export { app };
