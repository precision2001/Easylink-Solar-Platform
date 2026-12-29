import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Installer training: my progress, and marking a lesson done. */
type Ctx = { params: Promise<{ path?: string[] }> };
const to = async (ctx: Ctx) => `/training/${((await ctx.params).path ?? []).map(encodeURIComponent).join("/")}`;

export async function GET(_req: Request, ctx: Ctx) {
  return forwardBackendJson(await backendAuthedFetch("installer", await to(ctx)));
}
export async function PUT(_req: Request, ctx: Ctx) {
  return forwardBackendJson(await backendAuthedFetch("installer", await to(ctx), { method: "PUT", body: "{}" }));
}
