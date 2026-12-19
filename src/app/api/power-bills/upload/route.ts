import path from "node:path";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { compressImageFile } from "@/lib/server/image-compress";
import { savePrivateFile } from "@/lib/server/private-files";
import { clientIpFrom, createRateLimiter, isSameOriginRequest } from "@/lib/server/rate-limit";
import { signedInPortals } from "@/lib/server/power-bill-relay";

/**
 * Upload a power bill (PDF or photo) from the Platform Designer or a portal.
 * Saved privately; the link is then read by Easylink AI or saved with typed figures.
 * Visitors who aren't signed in (the designer) are limited per IP.
 */
const MAX_BYTES = 8 * 1024 * 1024;
const TYPES: Record<string, string> = { "application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif" };
const visitorLimit = createRateLimiter({ limit: 8, windowMs: 60 * 60 * 1000 });

export async function POST(request: Request) {
  if (!isSameOriginRequest(request.headers, request.url)) return NextResponse.json({ message: "Not allowed." }, { status: 403 });
  const signedIn = (await signedInPortals()).length > 0;
  if (!signedIn && !visitorLimit.check(`bill-upload:${clientIpFrom(request.headers)}`).allowed) {
    return NextResponse.json({ message: "Too many uploads from here. Please type the figures instead." }, { status: 429 });
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ message: "Invalid form data." }, { status: 400 });
  }
  const upload = form.get("file");
  if (!(upload instanceof File)) return NextResponse.json({ message: "Choose a bill to upload." }, { status: 400 });
  const ext = TYPES[upload.type];
  if (!ext) return NextResponse.json({ message: "Upload the bill as a PDF, JPG, PNG or WebP." }, { status: 400 });
  const file = await compressImageFile(upload);
  if (!file.size) return NextResponse.json({ message: "That file is empty." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ message: "That bill is too large (max 8 MB)." }, { status: 400 });
  const finalExt = TYPES[file.type] ?? ext;
  const name = `${randomUUID()}${finalExt}`;
  const url = await savePrivateFile("chat", [name], Buffer.from(await file.arrayBuffer()));
  const original = path.basename(upload.name || `power-bill${finalExt}`).replace(/[^\w.\-()\s]/g, "_").slice(0, 120);
  return NextResponse.json({ data: { url, fileName: original, mimeType: file.type } });
}
