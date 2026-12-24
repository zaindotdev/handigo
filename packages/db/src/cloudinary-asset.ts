export function parseLegacyVerificationAsset(value: string, cloudName: string) {
  const url = new URL(value);
  const prefix = `/${cloudName}/`;
  if (
    url.protocol !== "https:" ||
    url.hostname !== "res.cloudinary.com" ||
    url.username ||
    url.password ||
    !url.pathname.startsWith(prefix) ||
    url.search ||
    url.hash
  )
    throw new Error("Unrecognized legacy asset origin");
  const match = url.pathname
    .slice(prefix.length)
    .match(/^(image|video|raw)\/upload\/(?:v\d+\/)?(handigo\/[^?]+)$/);
  if (!match) throw new Error("Unrecognized legacy asset path");
  const resourceType = match[1] as "image" | "video" | "raw";
  const fullId = decodeURIComponent(match[2]!);
  if (fullId.includes("..") || !/\.(jpg|jpeg|png|webp|pdf|m4a|mp4|heic)$/i.test(fullId))
    throw new Error("Unsupported legacy asset");
  return {
    resourceType,
    publicId: resourceType === "raw" ? fullId : fullId.replace(/\.[^.]+$/, ""),
  };
}
