import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ docId: string }> };

/** Remove a business document. The file is kept with the activity log. */
export async function DELETE(_req: Request, ctx: Ctx) {
  const { docId } = await ctx.params;
  if (!UUID.test(docId)) return Response.json({ message: "Not found" }, { status: 404 });
  return forwardBackendJson(await backendAuthedFetch("installer", `/installer-org/me/documents/${docId}`, { method: "DELETE" }));
}
