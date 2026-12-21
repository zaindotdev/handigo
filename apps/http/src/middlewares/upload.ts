// multer.ts
import multer from "multer";
import path from "path";
import fs from "fs";
import type { NextFunction, Request, Response } from "express";
import { ApiResponse } from "../utils/response";
import { allowedUpload, matchesUploadSignature } from "./upload-policy";

const TMP_DIR = path.join(process.cwd(), "tmp", "uploads");

// multer won't create the destination folder itself — do it once up
// front so the first upload doesn't fail with ENOENT.
if (!fs.existsSync(TMP_DIR)) {
  fs.mkdirSync(TMP_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, TMP_DIR);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${uniqueSuffix}${path.extname(file.originalname)}`);
  },
});

export const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // modern phone photos commonly exceed 5MB
});

const serviceRequestImageUpload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (allowedUpload(file) && file.fieldname === "images") {
      callback(null, true);
      return;
    }
    callback(new Error("Only image files can be uploaded."));
  },
});

async function removeUploadedFiles(files: Express.Multer.File[] = []) {
  await Promise.all(
    files.map((file) => fs.promises.unlink(file.path).catch(() => undefined)),
  );
}

export function uploadServiceRequestImages(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  serviceRequestImageUpload.array("images", 5)(req, res, async (error) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (error) {
      await removeUploadedFiles(files);
      if (error instanceof multer.MulterError) {
        const message =
          error.code === "LIMIT_FILE_SIZE"
            ? "Each image must be 10 MB or smaller."
            : "Attach no more than five images at a time.";
        ApiResponse.badRequest(res, message);
        return;
      }
      if (error.message === "Only image files can be uploaded.") {
        ApiResponse.badRequest(res, "Only image files can be uploaded.");
        return;
      }
      next(error);
      return;
    }

    const invalidFile = [];
    for (const file of files) {
      const bytes = new Uint8Array(await fs.promises.readFile(file.path));
      if (!matchesUploadSignature(file.mimetype, bytes)) invalidFile.push(file);
    }

    if (invalidFile.length > 0) {
      await removeUploadedFiles(files);
      ApiResponse.badRequest(
        res,
        "Each uploaded image must be a valid JPEG, PNG, or WebP file.",
      );
      return;
    }

    next();
  });
}

export function normalizeServiceRequestMultipart(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (!req.is("multipart/form-data")) {
    next();
    return;
  }

  const body = req.body as Record<string, unknown>;
  if (typeof body.jobLocation === "string") {
    try {
      body.jobLocation = JSON.parse(body.jobLocation);
    } catch {
      ApiResponse.badRequest(res, "jobLocation must be valid JSON");
      return;
    }
  }
  if (typeof body.budget === "string") body.budget = Number(body.budget);
  if (typeof body.imageUrls === "string") {
    try {
      body.imageUrls = JSON.parse(body.imageUrls);
    } catch {
      ApiResponse.badRequest(res, "imageUrls must be valid JSON");
      return;
    }
  }
  next();
}

export function uploadMessageAttachments(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  upload.array("attachments", 5)(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      const message =
        error.code === "LIMIT_FILE_SIZE"
          ? "Each attachment must be 10 MB or smaller."
          : "Attach no more than five files at a time.";
      ApiResponse.badRequest(res, message);
      return;
    }
    next(error);
  });
}
