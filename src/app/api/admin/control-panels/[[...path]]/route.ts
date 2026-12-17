import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Proxy for Control panels (Operations). Read only: the backend has no route that changes a setting yet, and allows ADMIN only. */
type Ctx = { params: Promise<{ path?: string[] }> };

export async function GET(req: Request, ctx: Ctx) {
  const { path = [] } = await ctx.params;
  const suffix = path.map(encodeURIComponent).join("/");
  const res = await backendAuthedFetch("admin", `/control-panels${suffix ? `/${suffix}` : ""}${new URL(req.url).search}`, { method: "GET" });
  return forwardBackendJson(res);
}
