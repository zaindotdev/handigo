import "dotenv/config";

const required = [
  "DATABASE_URL",
  "REDIS_URL",
  "NODE_ENV",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
  "ACCESS_TOKEN_SECRET",
  "REFRESH_TOKEN_SECRET",
  "ACCESS_TOKEN_EXPIRY",
  "REFRESH_TOKEN_EXPIRY",
  "SESSION_SECRET",
  "FRONTEND_URL",
  "CORS_ORIGIN",
];
const missing = required.filter((name) => !process.env[name]?.trim());
if (missing.length) {
  throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
}
if (!["production", "development", "test"].includes(process.env.NODE_ENV!)) {
  throw new Error("NODE_ENV must be production, development, or test");
}
process.on("unhandledRejection", () => {
  console.error("Fatal unhandled promise rejection");
  process.exit(1);
});
process.on("uncaughtException", () => {
  console.error("Fatal uncaught exception");
  process.exit(1);
});
