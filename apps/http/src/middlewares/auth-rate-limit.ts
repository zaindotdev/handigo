import { createHash } from "node:crypto";
import type { RequestHandler } from "express";
import { appLogger } from "logger";
import { ApiResponse } from "../utils/response";

const defaults = {
  login: 10,
  register: 5,
  "password-reset": 3,
  "password-reset-confirm": 10,
  "verify-email-resend": 5,
  refresh: 120,
};
export type AuthRateAction = keyof typeof defaults;
export interface AuthRateStore {
  status?: string;
  eval(
    script: string,
    keyCount: number,
    ...args: (string | number)[]
  ): Promise<unknown>;
}

// One atomic operation counts both buckets and preserves their original TTLs.
export const authRateScript = `
local retry = 0
for i, key in ipairs(KEYS) do
  local count = redis.call('INCR', key)
  if count == 1 then redis.call('EXPIRE', key, ARGV[1]) end
  local ttl = redis.call('TTL', key)
  if ttl < 0 then redis.call('EXPIRE', key, ARGV[1]); ttl = tonumber(ARGV[1]) end
  if count > tonumber(ARGV[i + 1]) then retry = math.max(retry, math.max(1, ttl)) end
end
return retry
`;

function positiveEnv(name: string, fallback: number, maximum: number) {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 && value <= maximum
    ? value
    : fallback;
}

export function authRateOptions(action: AuthRateAction) {
  return {
    windowSeconds: positiveEnv(
      `AUTH_RATE_LIMIT_${action.replaceAll("-", "_").toUpperCase()}_WINDOW_SECONDS`,
      action === "register" || action === "password-reset" ? 3600 : 900,
      86400,
    ),
    limit: positiveEnv(
      `AUTH_RATE_LIMIT_${action.replaceAll("-", "_").toUpperCase()}_MAX`,
      defaults[action],
      10000,
    ),
    ipMultiplier: positiveEnv("AUTH_RATE_LIMIT_IP_MULTIPLIER", 1, 200),
    timeoutMs: positiveEnv("AUTH_RATE_LIMIT_TIMEOUT_MS", 300, 5000),
    failClosed: process.env.AUTH_RATE_LIMIT_FAIL_CLOSED === "true",
  };
}

export function createAuthRateLimit(
  action: AuthRateAction,
  store: AuthRateStore,
  options = authRateOptions(action),
  unavailable: () => void = () =>
    appLogger.error("Authentication rate limiter unavailable", {
      action,
      mode: options.failClosed ? "fail-closed" : "fail-open",
    }),
): RequestHandler {
  return async (req, res, next) => {
    const hash = (value: string) =>
      createHash("sha256").update(value).digest("hex");
    const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
    const keys = [`rate:auth:${action}:ip:${hash(ip)}`];
    const limits = [options.limit * options.ipMultiplier];
    const email =
      req.user?.email ??
      (typeof req.body?.email === "string" ? req.body.email : "");
    const normalizedEmail = email.trim().toLowerCase();

    if (normalizedEmail) {
      keys.push(`rate:auth:${action}:email:${hash(normalizedEmail)}`);
      limits.push(options.limit);
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      if (store.status && store.status !== "ready")
        throw new Error("Rate store not ready");
      const timeout = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error("Rate store timeout")),
          options.timeoutMs,
        );
      });
      const result = await Promise.race([
        store.eval(
          authRateScript,
          keys.length,
          ...keys,
          options.windowSeconds,
          ...limits,
        ),
        timeout,
      ]);
      const retryAfter = Number(result);
      if (!Number.isFinite(retryAfter) || retryAfter < 0)
        throw new Error("Invalid rate store result");
      if (retryAfter > 0) {
        res.setHeader(
          "Retry-After",
          String(Math.max(1, Math.ceil(retryAfter))),
        );
        ApiResponse.error(
          res,
          "Too many authentication attempts. Try again later.",
          429,
          "RATE_LIMITED",
        );
        return;
      }
    } catch {
      unavailable();
      if (options.failClosed) {
        res.setHeader("Retry-After", "1");
        ApiResponse.error(
          res,
          "Authentication is temporarily unavailable. Try again shortly.",
          503,
          "RATE_LIMIT_UNAVAILABLE",
        );
        return;
      }
    } finally {
      if (timer) clearTimeout(timer);
    }
    next();
  };
}
