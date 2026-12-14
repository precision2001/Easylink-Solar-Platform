import { NextResponse } from "next/server";
import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Job paperwork for installers: /jobs/:leadId/(kit|site|site/:kind|commissioning|handover|handover/share). */
type Ctx = { params: Promise<{ path: string[] }> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PART = /^(kit|site|commissioning|handover|share|swms|risk)$/;

async function relay(req: Request, ctx: Ctx, method: string) {
  const { path } = await ctx.params;
  // Installs in progress for the crew pages.
  if (method === "GET" && path?.length === 2 && path[0] === "crew" && path[1] === "jobs") {
    return forwardBackendJson(await backendAuthedFetch("installer", "/job-paperwork/crew/jobs"));
  }
  const [jobs, leadId, ...rest] = path ?? [];
  if (jobs !== "jobs" || !leadId || !UUID.test(leadId) || !rest.length || rest.length > 2 || !rest.every((p) => PART.test(p))) {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }
  const body = method === "GET" ? undefined : (await req.text()) || "{}";
  return forwardBackendJson(await backendAuthedFetch("installer", `/job-paperwork/jobs/${leadId}/${rest.join("/")}`, {
    method, headers: body ? { "Content-Type": "application/json" } : undefined, body,
  }));
}

export const GET = (req: Request, ctx: Ctx) => relay(req, ctx, "GET");
export const POST = (req: Request, ctx: Ctx) => relay(req, ctx, "POST");
export const PUT = (req: Request, ctx: Ctx) => relay(req, ctx, "PUT");
