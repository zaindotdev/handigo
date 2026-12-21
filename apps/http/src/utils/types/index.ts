import type { NextFunction } from "express";
import type { SafeUser } from "..";

export type RequestUser = SafeUser;

declare global {
  namespace Express {
    interface User extends SafeUser {}

    interface RequestHandler {
      (req: Request, res: Response, next: NextFunction): void | Promise<void>;
    }
  }

}
