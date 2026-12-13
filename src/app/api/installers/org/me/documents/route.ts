import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";
import { compressImageFile } from "@/lib/server/image-compress";
import { savePrivateFile } from "@/lib/server/private-files";

const MAX = 12 * 1024 * 1024;
const TYPES = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);

/** Business documents: insurance, workers compensation, subcontract agreement. */
export async function GET() {
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-org/me/documents"));
}

/** Add one: an optional file (PDF or photo, kept private) plus its kind, number and expiry. */
export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ message: "Invalid form." }, { status: 400 });
  }
  const meRes = await backendAuthedFetch("installer", "/installer-org/me");
  if (!meRes.ok) return forwardBackendJson(meRes);
  const me = (await meRes.json()) as { data?: { organisation?: { id?: string } } };
  const orgId = me.data?.organisation?.id;
  if (!orgId) return NextResponse.json({ message: "Business not found." }, { status: 404 });

  let fileUrl: string | null = null;
  let fileName: string | null = null;
  const raw = form.get("file");
  if (raw instanceof File && raw.size) {
    const file = await compressImageFile(raw);
    if (file.size > MAX) return NextResponse.json({ message: "File too large (max 12 MB)." }, { status: 400 });
    if (!TYPES.has(file.type)) return NextResponse.json({ message: "Upload a PDF or a photo." }, { status: 400 });
    const ext = (path.extname(file.name) || (file.type === "application/pdf" ? ".pdf" : ".jpg")).replace(/[^A-Za-z0-9.]/g, "").slice(0, 10);
    fileUrl = await savePrivateFile("business-documents", [orgId, `${randomUUID()}${ext}`], Buffer.from(await file.arrayBuffer()));
    fileName = file.name.replace(/[^\w.\-()\s]/g, "_").slice(0, 255);
  }
  const str = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" && v.trim() ? v.trim() : null;
  };
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-org/me/documents", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind: str("kind"), label: str("label"), number: str("number"), expiresAt: str("expiresAt"), fileUrl, fileName }),
  }));
}
