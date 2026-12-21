// middleware/authorize.ts
import type { Request, Response, NextFunction } from "express";
import { ApiResponse } from "../utils/response";
import type { RequestUser } from "../utils/types"; // wherever RequestUser union lives

export function requireRole(...allowedRoles: RequestUser["role"][]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      ApiResponse.error(res, "Authentication required", 401, "Unauthorized");
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      ApiResponse.error(res, "Insufficient permissions", 403, "Forbidden");
      return;
    }

    next();
  };
}
