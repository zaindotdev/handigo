import type { Response } from "express";

interface ApiSuccessBody<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

interface ApiErrorBody {
  success: false;
  error: {
    message: string;
    code?: string;
    details?: unknown;
  };
}

export class ApiResponse {
  static success<T>(
    res: Response,
    data: T,
    status = 200,
    meta?: Record<string, unknown>,
  ): Response<ApiSuccessBody<T>> {
    const body: ApiSuccessBody<T> = { success: true, data };
    if (meta) body.meta = meta;
    return res.status(status).json(body);
  }

  static created<T>(res: Response, data: T): Response<ApiSuccessBody<T>> {
    return ApiResponse.success(res, data, 201);
  }

  static noContent(res: Response): Response {
    return res.status(204).send();
  }

  static error(
    res: Response,
    message: string,
    status = 500,
    code?: string,
    details?: unknown,
  ): Response<ApiErrorBody> {
    const body: ApiErrorBody = { success: false, error: { message } };
    if (code) body.error.code = code;
    if (details !== undefined) body.error.details = details;
    return res.status(status).json(body);
  }

  static badRequest(res: Response, message: string, details?: unknown) {
    return ApiResponse.error(res, message, 400, "BAD_REQUEST", details);
  }

  static unauthorized(res: Response, message = "Unauthorized") {
    return ApiResponse.error(res, message, 401, "UNAUTHORIZED");
  }

  static forbidden(res: Response, message = "Forbidden") {
    return ApiResponse.error(res, message, 403, "FORBIDDEN");
  }

  static notFound(res: Response, message = "Not found") {
    return ApiResponse.error(res, message, 404, "NOT_FOUND");
  }

  static conflict(res: Response, message: string, details?: unknown) {
    return ApiResponse.error(res, message, 409, "CONFLICT", details);
  }

  static internal(res: Response, message = "Internal server error") {
    return ApiResponse.error(res, message, 500, "INTERNAL_ERROR");
  }
}
