import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Takes a document off the job. The file stays in private storage, because the
 * paperwork trail lets the team put it back.
 */
export async function DELETE(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return forwardBackendJson(await backendAuthedFetch("installer", `/installer-customer-documents/${encodeURIComponent(id)}`, { method: "DELETE", body: (await request.text()) || "{}" }));
}
