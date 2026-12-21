import { createHash } from "node:crypto";
import type { FileUploadResult } from "@handigo/jobs";

export async function uploadToCloudinary(
  localFilePath: string,
  folder: string,
  privateVerification: boolean,
  config: { cloudName: string; apiKey: string; apiSecret: string },
): Promise<FileUploadResult> {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signatureParams = {
    folder,
    timestamp,
    unique_filename: "true",
    use_filename: "true",
    ...(privateVerification && { type: "authenticated" }),
  };
  const signatureBase = Object.entries(signatureParams)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  const signature = createHash("sha1")
    .update(`${signatureBase}${config.apiSecret}`)
    .digest("hex");

  const file = Bun.file(localFilePath);
  if (!(await file.exists())) {
    throw new Error(`Upload file does not exist: ${localFilePath}`);
  }

  const form = new FormData();
  form.append(
    "file",
    new File([await file.arrayBuffer()], file.name ?? "upload"),
  );
  form.append("api_key", config.apiKey);
  form.append("timestamp", timestamp);
  form.append("folder", folder);
  form.append("use_filename", "true");
  form.append("unique_filename", "true");
  form.append("signature", signature);
  if (privateVerification) form.append("type", "authenticated");

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${config.cloudName}/${privateVerification ? "raw" : "auto"}/upload`,
    { method: "POST", body: form },
  );
  const payload = (await response.json()) as {
    secure_url?: string;
    public_id?: string;
    error?: { message?: string };
  };

  if (!response.ok || !payload.secure_url || !payload.public_id) {
    throw new Error(
      payload.error?.message ||
        `Cloudinary upload failed with status ${response.status}`,
    );
  }

  return { secureUrl: payload.secure_url, publicId: payload.public_id };
}
