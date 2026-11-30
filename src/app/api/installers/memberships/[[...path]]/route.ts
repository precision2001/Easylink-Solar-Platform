import {
  backendAuthedFetch,
  forwardBackendJson,
} from "@/lib/server/backend-authed-fetch";

/**
 * Proxy for installer membership checkout: plans, promotion code check,
 * Stripe checkout and the return-page refresh. Swaps the installer cookie
 * for a bearer token; the backend checks every price and code.
 */
const BASE = "/memberships";
type Ctx = { params: Promise<{ path?: string[] }> };

async function proxy(req: Request, ctx: Ctx, method: "GET" | "POST") {
  const { path = [] } = await ctx.params;
  const suffix = path.map(encodeURIComponent).join("/");
  const body = method === "POST" ? await req.text() : undefined;
  const res = await backendAuthedFetch("installer", `${BASE}${suffix ? `/${suffix}` : ""}`, {
    method,
    ...(body !== undefined ? { headers: { "Content-Type": "application/json" }, body } : {}),
  });
  return forwardBackendJson(res);
}

export const GET = (req: Request, ctx: Ctx) => proxy(req, ctx, "GET");
export const POST = (req: Request, ctx: Ctx) => proxy(req, ctx, "POST");
