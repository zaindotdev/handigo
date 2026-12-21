import type { Request, Response } from "express";
import { ApiResponse } from "../utils/response";
import { checkDb, checkRedis } from "../services/healthcheck.service";

export async function healthcheck(req: Request, res: Response) {
  const [dbStatus, redisStatus] = await Promise.all([checkDb(), checkRedis()]);

  const status = dbStatus === "ok" && redisStatus === "ok" ? "ok" : "degraded";
  const httpStatus = status === "ok" ? 200 : 503;

  return ApiResponse.success(
    res,
    { status, dbStatus, redisStatus },
    httpStatus,
  );
}

export async function readiness(_req: Request, res: Response) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const checks = await Promise.race([
      Promise.all([checkDb(), checkRedis()]),
      new Promise<never>((_resolve, reject) => {
        timeout = setTimeout(
          () => reject(new Error("Readiness timed out")),
          5000,
        );
      }),
    ]);
    const ready = checks.every((status) => status === "ok");
    return res
      .status(ready ? 200 : 503)
      .json({ status: ready ? "ok" : "degraded" });
  } catch {
    return res.status(503).json({ status: "degraded" });
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}
