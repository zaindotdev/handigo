import { config } from "dotenv";
import path from "node:path";

config();

if (process.env.NODE_ENV !== "production" && !process.env.REDIS_URL) {
  config({ path: path.resolve(process.cwd(), "../http/.env") });
}

const required = [
  "DATABASE_URL",
  "REDIS_URL",
  "NODE_ENV",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
  "EXPO_ACCESS_TOKEN",
];
const missing = required.filter((name) => !process.env[name]?.trim());
if (missing.length) {
  throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
}
if (!["production", "development", "test"].includes(process.env.NODE_ENV!)) {
  throw new Error("NODE_ENV must be production, development, or test");
}
function describeError(error: unknown): string {
  if (error instanceof Error) return error.stack ?? error.message;
  return String(error);
}

process.on("unhandledRejection", (reason) => {
  console.error(`Fatal unhandled promise rejection: ${describeError(reason)}`);
  process.exit(1);
});
process.on("uncaughtException", (error) => {
  console.error(`Fatal uncaught exception: ${describeError(error)}`);
  process.exit(1);
});
