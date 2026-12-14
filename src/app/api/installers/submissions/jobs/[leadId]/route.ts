import { NextResponse } from "next/server";
import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Manual submissions on one of the installer's jobs (read-only): status and reference number. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_req: Request, ctx: { params: Promise<{ leadId: string }> }) {
  const { leadId } = await ctx.params;
  if (!UUID.test(leadId)) return NextResponse.json({ message: "Not found" }, { status: 404 });
  return forwardBackendJson(await backendAuthedFetch("installer", `/submissions/jobs/${leadId}`));
}
