import "dotenv/config";
import { parseLegacyVerificationAsset } from "../src/utils/legacy-verification-asset";
import { prisma } from "@handigo/db";
import { v2 as cloudinary } from "cloudinary";

// Read-only by default. Apply is restricted to a local database by this task.
const apply = process.argv.includes("--apply");
const connection = new URL(process.env.DATABASE_URL ?? "");
if (apply && !["localhost", "127.0.0.1"].includes(connection.hostname))
  throw new Error("Apply requires a local development database");
const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
if (!cloudName)
  throw new Error(
    "CLOUDINARY_CLOUD_NAME is required to validate asset ownership",
  );
cloudinary.config({
  cloud_name: cloudName,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

try {
  const records = await prisma.verification.findMany({
    where: { NOT: { documentUrls: { equals: [] } } },
  });
  let migrated = 0;
  let unsupported = 0;
  for (const record of records) {
    let assets: ReturnType<typeof parseLegacyVerificationAsset>[];
    try {
      assets = record.documentUrls.map((value) =>
        parseLegacyVerificationAsset(value, cloudName),
      );
    } catch {
      unsupported++;
      continue;
    }
    if (!apply) continue;
    // Use deterministic IDs so interrupted copies can be retried. Preserve legacy
    // URLs until old copies are destroyed, allowing cleanup to resume on failure.
    const ids: string[] =
      record.documentPublicIds.length === record.documentUrls.length &&
      record.documentPublicIds.every((id) =>
        id.startsWith("handigo/verification/legacy/"),
      )
        ? [...record.documentPublicIds]
        : [];
    for (let index = ids.length; index < record.documentUrls.length; index++) {
      const result = await cloudinary.uploader.upload(
        record.documentUrls[index]!,
        {
          resource_type: "raw",
          type: "authenticated",
          public_id: `handigo/verification/legacy/${record.id}/${index}`,
          overwrite: false,
        },
      );
      ids.push(result.public_id);
    }
    await prisma.verification.update({
      where: { id: record.id, updatedAt: record.updatedAt },
      data: { documentPublicIds: ids },
    });
    for (const asset of assets) {
      const result = await cloudinary.uploader.destroy(asset.publicId, {
        resource_type: asset.resourceType,
        type: "upload",
        invalidate: true,
      });
      if (!["ok", "not found"].includes(result.result))
        throw new Error("Legacy asset deletion failed; retry migration");
    }
    await prisma.verification.update({
      where: { id: record.id, documentPublicIds: { equals: ids } },
      data: { documentUrls: [] },
    });
    migrated++;
  }
  // Counts only: never print URLs, credentials, signed links or document IDs.
  console.log(
    JSON.stringify({
      mode: apply ? "apply" : "dry-run",
      records: records.length,
      unsupported,
      migrated,
    }),
  );
  if (unsupported) process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
