import path from "node:path";

const extensions: Record<string, string[]> = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
  "application/pdf": [".pdf"],
};

export function allowedUpload(file: {
  originalname: string;
  mimetype: string;
  fieldname: string;
}) {
  return (
    Boolean(
      extensions[file.mimetype]?.includes(
        path.extname(file.originalname).toLowerCase(),
      ),
    ) &&
    (file.mimetype !== "application/pdf" || file.fieldname === "documents")
  );
}

export function matchesUploadSignature(mime: string, bytes: Uint8Array) {
  const head = Buffer.from(bytes);
  if (mime === "image/jpeg")
    return (
      head.length >= 3 &&
      head[0] === 0xff &&
      head[1] === 0xd8 &&
      head[2] === 0xff
    );
  if (mime === "image/png")
    return head
      .subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mime === "image/webp")
    return (
      head.length >= 12 &&
      head.toString("ascii", 0, 4) === "RIFF" &&
      head.toString("ascii", 8, 12) === "WEBP"
    );
  if (mime === "application/pdf")
    return head.toString("ascii", 0, 5) === "%PDF-";
  return false;
}
