import { unlink } from "node:fs/promises";
import { backendAuthedFetch } from "@/lib/server/backend-authed-fetch";
import { findPrivateFile, parseFileUrl } from "@/lib/server/private-files";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ docId: string }> };

/** Remove a business document and its file. */
export async function DELETE(_req: Request, ctx: Ctx) {
  const { docId } = await ctx.params;
  if (!UUID.test(docId)) return Response.json({ message: "Not found" }, { status: 404 });
  const res = await backendAuthedFetch("installer", `/installer-org/me/documents/${docId}`, { method: "DELETE" });
  const text = await res.text();
  if (res.ok) {
    try {
      const url = (JSON.parse(text) as { data?: { removedFileUrl?: string } }).data?.removedFileUrl;
      const f = url ? parseFileUrl(url) : null;
      const p = f?.kind === "business-documents" ? await findPrivateFile(f.kind, f.parts) : null;
      if (p) await unlink(p).catch(() => undefined);
    } catch {
      /* the record is gone either way */
    }
  }
  return new Response(text, { status: res.status, headers: { "Content-Type": "application/json" } });
}
