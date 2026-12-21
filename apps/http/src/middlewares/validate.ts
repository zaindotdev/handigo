import type { Request, Response, NextFunction } from "express";
import type { ZodType } from "zod";

export const validate =
  (schema: ZodType) => (req: Request, res: Response, next: NextFunction) => {
    const isQuerySource = req.method === "GET" || req.method === "DELETE";
    const source = isQuerySource ? req.query : req.body;

    const result = schema.safeParse(source);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: result.error.flatten(),
      });
    }

    if (isQuerySource) {
      // Express 5 exposes req.query through a getter. Mutating the object it
      // returns is lost when the controller reads req.query again, so replace
      // the request property with the parsed values for this request.
      Object.defineProperty(req, "query", {
        value: result.data,
        writable: true,
        enumerable: true,
        configurable: true,
      });
    } else {
      req.body = result.data;
    }

    next();
  };

export const validateParams =
  (schema: ZodType) => (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Validation failed",
          errors: result.error.flatten(),
        });
    }
    req.params = result.data as typeof req.params;
    next();
  };
