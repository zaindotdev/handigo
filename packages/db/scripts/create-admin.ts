import { createInterface, emitKeypressEvents, type Key } from "node:readline";
import { fileURLToPath } from "node:url";
import type { Pool } from "pg";
import type { PrismaClient } from "../generated/prisma/client";
import {
  emailSchema,
  nameSchema,
  passwordSchema,
} from "../../validations/src/schema/common";

export interface AdminCredentials {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export async function createAdmin(
  db: Pick<PrismaClient, "user">,
  credentials: AdminCredentials,
) {
  const firstName = nameSchema.parse(credentials.firstName);
  const lastName = nameSchema.parse(credentials.lastName);
  const email = emailSchema.parse(credentials.email.trim().toLowerCase());
  const password = passwordSchema.parse(credentials.password);

  // Bun prehashes longer bcrypt passwords, unlike the HTTP API's bcrypt library.
  if (Buffer.byteLength(password, "utf8") > 72) {
    throw new Error(
      "Password must be at most 72 UTF-8 bytes for bcrypt compatibility.",
    );
  }

  const existing = await db.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true },
  });
  if (existing)
    throw new Error(
      "An account with this email already exists. No account was changed.",
    );

  const passwordHash = await Bun.password.hash(password, {
    algorithm: "bcrypt",
    cost: 10,
  });
  return db.user.create({
    data: {
      firstName,
      lastName,
      email,
      passwordHash,
      role: "ADMIN",
      authProvider: "EMAIL",
      status: "ACTIVE",
      emailVerified: true,
      hadOnboarded: true,
    },
    select: { id: true, email: true, role: true, emailVerified: true },
  });
}

class Cancelled extends Error {
  constructor() {
    super("Cancelled. No account was created.");
  }
}

function askText(label: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve, reject) => {
    let answered = false;
    rl.once("SIGINT", () => rl.close());
    rl.once("close", () => {
      if (!answered) reject(new Cancelled());
    });
    rl.question(label, (answer) => {
      answered = true;
      rl.close();
      resolve(answer);
    });
  });
}

function askPassword(label: string): Promise<string> {
  const input = process.stdin;
  const wasRaw = input.isRaw;
  const wasPaused = input.isPaused();
  process.stdout.write(label);
  emitKeypressEvents(input);
  input.setRawMode(true);
  input.resume();

  return new Promise((resolve, reject) => {
    let value = "";
    const cleanup = () => {
      input.removeListener("keypress", onKey);
      input.setRawMode(wasRaw);
      if (wasPaused) input.pause();
      process.stdout.write("\n");
    };
    const onKey = (text: string | undefined, key: Key) => {
      if (key.ctrl && (key.name === "c" || key.name === "d")) {
        cleanup();
        reject(new Cancelled());
      } else if (key.name === "return" || key.name === "enter") {
        cleanup();
        resolve(value);
      } else if (key.name === "backspace") {
        value = Array.from(value).slice(0, -1).join("");
      } else if (
        text &&
        !key.ctrl &&
        !key.meta &&
        !/[\u0000-\u001f\u007f]/.test(text)
      ) {
        value += text;
      }
    };
    input.on("keypress", onKey);
  });
}

async function main() {
  let db: PrismaClient | undefined;
  let pool: Pool | undefined;
  try {
    if (!process.stdin.isTTY || !process.stdout.isTTY) {
      throw new Error(
        "Run this command in an interactive terminal. Passwords are not accepted through pipes or arguments.",
      );
    }
    process.loadEnvFile(fileURLToPath(new URL("../.env", import.meta.url)));
    ({ prisma: db, pool } = await import("../src"));
    console.log("Create a Handigo administrator. Password input is hidden.");
    const firstName = await askText("First name: ");
    const lastName = await askText("Last name: ");
    const email = await askText("Email: ");
    const password = await askPassword(
      "Password (at least 8 characters, at most 72 UTF-8 bytes): ",
    );
    const confirmation = await askPassword("Confirm password: ");
    if (password !== confirmation)
      throw new Error("Passwords do not match. No account was created.");

    const admin = await createAdmin(db, {
      firstName,
      lastName,
      email,
      password,
    });
    console.log(
      `Admin created: ${admin.email} (${admin.id}). Email is verified.`,
    );
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P2002") {
      console.error(
        "An account with this email already exists. No account was changed.",
      );
    } else if (error instanceof Error && error.name === "ZodError") {
      // Zod messages contain validation issues, without exposing the submitted password.
      console.error(error.message);
    } else {
      console.error(
        error instanceof Error ? error.message : "Unable to create admin.",
      );
    }
    process.exitCode = error instanceof Cancelled ? 130 : 1;
  } finally {
    await db?.$disconnect();
    await pool?.end();
  }
}

if (import.meta.main) await main();
