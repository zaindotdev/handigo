import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const connectionString = process.env.DATABASE_URL || process.env.DIRECT_URL;
if (!connectionString) {
  throw new Error("Missing required environment variable: DATABASE_URL");
}

let databaseUrl: URL;
try {
  databaseUrl = new URL(connectionString);
} catch {
  throw new Error("DATABASE_URL must be a valid PostgreSQL URL");
}
if (!["postgres:", "postgresql:"].includes(databaseUrl.protocol)) {
  throw new Error("DATABASE_URL must be a PostgreSQL URL");
}
if ([...databaseUrl.searchParams.keys()].some((key) => key.toLowerCase().startsWith("ssl"))) {
  throw new Error(
    "DATABASE_URL must not contain SSL parameters; SSL is configured in the database pool",
  );
}

const max = Number(process.env.DB_POOL_MAX ?? "5");
if (!Number.isSafeInteger(max) || max < 1) {
  throw new Error("DB_POOL_MAX must be a positive integer");
}

const isLocalDatabase =
  databaseUrl.hostname === "localhost" ||
  databaseUrl.hostname === "127.0.0.1" ||
  process.env.DB_SSL === "false";

export const pool = new Pool({
  connectionString,
  ssl: isLocalDatabase ? false : { rejectUnauthorized: false },
  max,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on("error", () => {
  console.error("Database pool idle connection error");
});

const adapter = new PrismaPg(pool);
export const prisma = new PrismaClient({ adapter });

export * from "../generated/prisma/client";

export { parseLegacyVerificationAsset } from "./cloudinary-asset";
