import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ leadId: string }> };

/** A licensed electrician signs the CoC for this job. */
export async function POST(_req: Request, ctx: Ctx) {
  const { leadId } = await ctx.params;
  if (!UUID.test(leadId)) return Response.json({ success: false, message: "Not found" }, { status: 404 });
  return forwardBackendJson(await backendAuthedFetch("installer", `/doc-checks/jobs/${leadId}/coc/sign`, { method: "POST", body: "{}" }));
}
