import cors from "cors";
import helmet from "helmet";

export function apiCors(allowedOrigins: string) {
  return cors({
    origin: allowedOrigins
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization", "X-Client-Platform"],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    preflightContinue: false,
    optionsSuccessStatus: 204,
  });
}

// These policies apply to API JSON, not the web document or Cloudinary assets.
export const apiHeaders = helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'none'"],
      baseUri: ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: { policy: "require-corp" },
  crossOriginResourcePolicy: { policy: "same-origin" },
});
