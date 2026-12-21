import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@handigo/db";
import { ApiResponse } from "./response";

export class AppError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status = 500, code?: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function handlePrismaError(err: Prisma.PrismaClientKnownRequestError, res: Response) {
  switch (err.code) {
    case "P2002": {
      const target = (err.meta?.target as string[] | undefined)?.join(", ");
      return ApiResponse.conflict(
        res,
        target ? `A record with this ${target} already exists` : "Duplicate record",
        { fields: err.meta?.target },
      );
    }
    case "P2025":
      return ApiResponse.notFound(res, "Record not found");
    case "P2003":
      return ApiResponse.conflict(
        res,
        "Cannot complete this operation because related records still exist",
        {
          field: err.meta?.field_name,
        },
      );
    default:
      return ApiResponse.internal(res, "Database error");
  }
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction,
) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof AppError) {
    return ApiResponse.error(res, err.message, err.status, err.code, err.details);
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    return handlePrismaError(err, res);
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    return ApiResponse.badRequest(res, "Invalid data provided to database query");
  }

  if (err instanceof SyntaxError && "body" in err) {
    return ApiResponse.badRequest(res, "Malformed JSON in request body");
  }

  console.error(err);
  return ApiResponse.internal(res);
}

export function notFoundHandler(req: Request, res: Response) {
  return ApiResponse.notFound(res, `Route ${req.method} ${req.originalUrl} not found`);
}
