import { NextResponse } from "next/server";
import { acceptCheck } from "@/lib/stc-pack/engine";
import { sharedAcceptanceLog } from "@/lib/stc-pack/acceptance-log";
import { installerActor, loadPackReport } from "@/lib/stc-pack/portal-report";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ leadId: string }> };

/** A person accepts one Check. A Fix is refused. Who and when are logged. */
export async function POST(req: Request, ctx: Ctx) {
  const { leadId } = await ctx.params;
  if (!UUID.test(leadId)) return NextResponse.json({ success: false, message: "Not found" }, { status: 404 });
  const actor = await installerActor();
  if (!actor) return NextResponse.json({ success: false, message: "Unauthorized." }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { ruleKey?: unknown; reason?: unknown } | null;
  const ruleKey = typeof body?.ruleKey === "string" ? body.ruleKey : "";
  const reason = typeof body?.reason === "string" ? body.reason : "";
  const { report, response } = await loadPackReport(leadId);
  if (!report) return response;
  const at = new Date().toISOString();
  const outcome = acceptCheck(report, { ruleKey, byId: actor.id, byName: actor.name, at, note: reason });
  if (!outcome.ok) return NextResponse.json({ success: false, message: outcome.error }, { status: 409 });
  sharedAcceptanceLog().append(leadId, { ruleKey, byId: actor.id, byName: actor.name, at, note: reason.trim() });
  return NextResponse.json({ success: true, message: "Check accepted", data: outcome.report });
}
