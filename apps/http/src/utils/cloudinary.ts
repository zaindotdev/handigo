import { enqueueFileUpload } from "@handigo/jobs/client";
import { appLogger as logger } from "logger";

const uploadOnCloudinary = async (
  localFilePath: string,
  folder = "handigo/uploads",
) => {
  if (!localFilePath) return null;

  try {
    const result = await enqueueFileUpload({ localFilePath, folder });
    return { secure_url: result.secureUrl, public_id: result.publicId };
  } catch (error) {
    logger.error("Queued Cloudinary upload failed", {
      file: localFilePath,
      error:
        error instanceof Error
          ? { message: error.message, stack: error.stack }
          : error,
    });
    await Bun.file(localFilePath).delete().catch(() => undefined);
    return null;
  }
};

export { uploadOnCloudinary };
