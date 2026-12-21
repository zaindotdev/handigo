import { v2 as cloudinary } from "cloudinary";

export function verificationDocumentUrl(publicId: string, now = Date.now()) {
  if (!publicId.startsWith("handigo/verification/") || publicId.includes(".."))
    throw new Error("Invalid verification asset ID");
  for (const name of [
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
  ]) {
    if (!process.env[name])
      throw new Error(`Missing required environment variable: ${name}`);
  }
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
  return cloudinary.utils.private_download_url(publicId, "", {
    resource_type: "raw",
    type: "authenticated",
    expires_at: Math.floor(now / 1000) + 120,
  });
}

export function hideVerificationDocuments<
  T extends { documentUrls: string[]; documentPublicIds: string[] },
>(verification: T) {
  const { documentPublicIds: _ids, ...safe } = verification;
  return { ...safe, documentUrls: [] as string[] };
}
