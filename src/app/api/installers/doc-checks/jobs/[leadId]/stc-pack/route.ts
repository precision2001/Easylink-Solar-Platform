import { loadPackReport } from "@/lib/stc-pack/portal-report";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ leadId: string }> };

/** The 12 STC pack checks for a job, with any logged acceptances applied. */
export async function GET(_req: Request, ctx: Ctx) {
  const { leadId } = await ctx.params;
  if (!UUID.test(leadId)) return Response.json({ success: false, message: "Not found" }, { status: 404 });
  const { response } = await loadPackReport(leadId);
  return response;
}
