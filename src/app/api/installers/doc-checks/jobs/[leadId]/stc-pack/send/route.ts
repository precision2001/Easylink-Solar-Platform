import { NextResponse } from "next/server";
import { backendAuthedFetch } from "@/lib/server/backend-authed-fetch";
import { installerActor, loadPackReport } from "@/lib/stc-pack/portal-report";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ leadId: string }> };

/**
 * Clears the pack for EasyLink Ops to email it to the STC partner.
 * Refused while any rule is a Fix, or a Check has not been accepted.
 * There is no partner mailbox in this app: clearing writes the audit row
 * the backend already keeps for "warnings accepted".
 */
export async function POST(_req: Request, ctx: Ctx) {
  const { leadId } = await ctx.params;
  if (!UUID.test(leadId)) return NextResponse.json({ success: false, message: "Not found" }, { status: 404 });
  const actor = await installerActor();
  if (!actor) return NextResponse.json({ success: false, message: "Unauthorized." }, { status: 401 });
  const { report, response } = await loadPackReport(leadId);
  if (!report) return response;
  if (!report.canSend) {
    return NextResponse.json({ success: false, message: report.blockReason ?? "This pack cannot be sent" }, { status: 409 });
  }
  const accepted = report.checks.filter((c) => c.acceptance);
  const reason = [
    `Pack cleared by ${actor.name}.`,
    accepted.length
      ? accepted.map((c) => `${c.key} accepted by ${c.acceptance!.byName} at ${c.acceptance!.at}: ${c.acceptance!.note}`).join(" ")
      : "All checks passed.",
  ]
    .join(" ")
    .replace(/\s+/g, " ")
    .slice(0, 500);
  let auditLogged = false;
  const audit = await backendAuthedFetch("installer", `/doc-checks/jobs/${leadId}/stc-pack/accept-warnings`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
  if (!(audit instanceof NextResponse)) {
    await audit.text().catch(() => "");
    auditLogged = audit.ok;
  }
  return NextResponse.json({
    success: true,
    message: "Pack cleared to email",
    data: { cleared: true, auditLogged, canSend: true, ready: true },
  });
}
