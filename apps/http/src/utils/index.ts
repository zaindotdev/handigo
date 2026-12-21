import type { User } from "@handigo/db";

export type SafeUser = Pick<
  User,
  | "id"
  | "email"
  | "firstName"
  | "lastName"
  | "avatarUrl"
  | "role"
  | "hadOnboarded"
  | "status"
  | "authProvider"
  | "createdAt"
  | "updatedAt"
>;

export function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

export function toSafeUser(user: User): SafeUser {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    avatarUrl: user.avatarUrl,
    role: user.role,
    hadOnboarded: user.hadOnboarded,
    status: user.status,
    authProvider: user.authProvider,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
