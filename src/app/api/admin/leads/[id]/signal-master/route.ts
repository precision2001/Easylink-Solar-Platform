import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return forwardBackendJson(await backendAuthedFetch("admin", `/leads/${encodeURIComponent(id)}/signal-master`, { cache: "no-store" }));
}
