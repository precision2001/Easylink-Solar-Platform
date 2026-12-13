import { NextResponse } from "next/server";
import { backendAuthedFetch } from "@/lib/server/backend-authed-fetch";
import { saveCustomerDocumentToPublic } from "@/lib/server/customer-document-upload";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ id: string }> };
type Intake = { leadId: string; customerId: string; attachments: { index: number; name: string; contentType?: string }[] };

/**
 * Files an email's attachments on the job it belongs to (linked by the job
 * reference in its subject or by the sender). Each file is stored privately
 * and added to the job's documents, where the AI checks it like any upload.
 */
export async function POST(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ message: "Not found" }, { status: 404 });
  const infoRes = await backendAuthedFetch("installer", `/email/messages/${id}/intake`);
  const info = (await infoRes.json().catch(() => null)) as { message?: string; data?: Intake } | null;
  if (!infoRes.ok || !info?.data) return NextResponse.json({ message: info?.message ?? "Couldn't read this email" }, { status: infoRes.status || 502 });
  const { leadId, customerId, attachments } = info.data;
  if (!attachments.length) return NextResponse.json({ message: "This email has no attachments" }, { status: 400 });

  const filed: string[] = [];
  const skipped: { name: string; reason: string }[] = [];
  for (const a of attachments.slice(0, 10)) {
    const res = await backendAuthedFetch("installer", `/email/messages/${id}/attachments/${a.index}`);
    if (!res.ok) { skipped.push({ name: a.name, reason: "couldn't download it from the mailbox" }); continue; }
    const type = res.headers.get("content-type") || a.contentType || "application/octet-stream";
    const file = new File([await res.arrayBuffer()], a.name, { type });
    const saved = await saveCustomerDocumentToPublic(customerId, file);
    if (!saved.ok) { skipped.push({ name: a.name, reason: saved.message }); continue; }
    const doc = await backendAuthedFetch("installer", "/installer-customer-documents", {
      method: "POST",
      body: JSON.stringify({ customerId, leadId, fileName: saved.fileName, mimeType: saved.mimeType, sizeBytes: saved.sizeBytes, url: saved.url }),
    });
    if (doc.ok) filed.push(a.name); else skipped.push({ name: a.name, reason: "the job refused it" });
  }
  return NextResponse.json({ success: true, data: { filed, skipped, leadId } });
}
