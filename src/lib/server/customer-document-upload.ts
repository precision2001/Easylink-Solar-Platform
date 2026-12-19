import path from "node:path";
import { randomUUID } from "node:crypto";
import { compressImageFile } from "@/lib/server/image-compress";
import { findPrivateFile, parseFileUrl, safeParts, savePrivateFile } from "@/lib/server/private-files";

const MAX_FILE_BYTES = 12 * 1024 * 1024;

const ALLOWED_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "text/plain",
  "application/zip",
  "application/x-zip-compressed",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);

export async function saveCustomerDocumentToPublic(
  customerId: string,
  upload: File,
): Promise<
  | {
      ok: true;
      url: string;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
    }
  | { ok: false; message: string }
> {
  if (!customerId.trim()) {
    return { ok: false, message: "Customer is required." };
  }

  // Every image is compressed before it is stored (lib/images/policy.ts).
  const file = await compressImageFile(upload);
  if (!file.size) {
    return { ok: false, message: "Empty file." };
  }

  if (file.size > MAX_FILE_BYTES) {
    return {
      ok: false,
      message: `File too large (max ${Math.round(MAX_FILE_BYTES / (1024 * 1024))} MB).`,
    };
  }

  const mime = file.type || "application/octet-stream";
  if (!ALLOWED_TYPES.has(mime) && !mime.startsWith("image/")) {
    return { ok: false, message: "This file type is not allowed." };
  }

  const original = file.name.replace(/[^\w.\-()\s]/g, "_").slice(0, 255);
  const ext =
    path.extname(original) ||
    (mime === "application/pdf"
      ? ".pdf"
      : mime === "image/png"
        ? ".png"
        : mime === "image/jpeg"
          ? ".jpg"
          : "");

  const storedName = `${randomUUID()}${ext.replace(/[^A-Za-z0-9.]/g, "").slice(0, 10)}`;
  if (!safeParts([customerId, storedName])) {
    return { ok: false, message: "Customer is not valid." };
  }
  // Private: served only to signed-in people who can see this customer (/api/files).
  const url = await savePrivateFile("customer-documents", [customerId, storedName], Buffer.from(await file.arrayBuffer()));
  return {
    ok: true,
    url,
    fileName: original || storedName,
    mimeType: mime,
    sizeBytes: file.size,
  };
}

/** The stored file for a document link (new or old form), for deleting it. */
export async function customerDocumentPathFromUrl(url: string): Promise<string | null> {
  const f = parseFileUrl(url);
  return f?.kind === "customer-documents" ? findPrivateFile(f.kind, f.parts) : null;
}
