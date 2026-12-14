import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

type Ctx = { params: Promise<{ id: string }> };

/** Read-only plan for a lead assigned to this installer. The backend refuses any other lead. */
export async function GET(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return forwardBackendJson(await backendAuthedFetch("installer", `/leads/${encodeURIComponent(id)}/signal-master`, { cache: "no-store" }));
}
