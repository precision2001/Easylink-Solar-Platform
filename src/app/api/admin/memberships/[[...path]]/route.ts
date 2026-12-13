import {
  backendAuthedFetch,
  forwardBackendJson,
} from "@/lib/server/backend-authed-fetch";

/**
 * Proxy for the Promotions screen: promotion codes and installer memberships.
 * Swaps the admin cookie for a bearer token; the backend allows ADMIN only.
 */
const BASE = "/memberships";
type Ctx = { params: Promise<{ path?: string[] }> };

async function proxy(req: Request, ctx: Ctx, method: "GET" | "POST" | "PATCH" | "PUT") {
  const { path = [] } = await ctx.params;
  const suffix = path.map(encodeURIComponent).join("/");
  const body = method === "GET" ? undefined : await req.text();
  const res = await backendAuthedFetch("admin", `${BASE}${suffix ? `/${suffix}` : ""}`, {
    method,
    ...(body !== undefined ? { headers: { "Content-Type": "application/json" }, body } : {}),
  });
  return forwardBackendJson(res);
}

export const GET = (req: Request, ctx: Ctx) => proxy(req, ctx, "GET");
export const POST = (req: Request, ctx: Ctx) => proxy(req, ctx, "POST");
export const PATCH = (req: Request, ctx: Ctx) => proxy(req, ctx, "PATCH");
export const PUT = (req: Request, ctx: Ctx) => proxy(req, ctx, "PUT");
