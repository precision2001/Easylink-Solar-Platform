import {
  backendAuthedFetch,
  forwardBackendJson,
} from "@/lib/server/backend-authed-fetch";

/**
 * Proxy for the do-not-call list behind the Do not call page. It swaps the
 * admin cookie for a bearer token and forwards; the backend decides who may
 * read or change the list.
 */
const BASE = "/do-not-call";

async function proxy(
  req: Request,
  ctx: { params: Promise<{ path?: string[] }> },
  method: "GET" | "POST" | "DELETE",
) {
  const { path = [] } = await ctx.params;
  const suffix = path.map(encodeURIComponent).join("/");
  const body = method === "POST" ? await req.text() : undefined;
  const res = await backendAuthedFetch("admin", `${BASE}${suffix ? `/${suffix}` : ""}`, {
    method,
    ...(body !== undefined ? { headers: { "Content-Type": "application/json" }, body } : {}),
  });
  return forwardBackendJson(res);
}

type Ctx = { params: Promise<{ path?: string[] }> };
export const GET = (req: Request, ctx: Ctx) => proxy(req, ctx, "GET");
export const POST = (req: Request, ctx: Ctx) => proxy(req, ctx, "POST");
export const DELETE = (req: Request, ctx: Ctx) => proxy(req, ctx, "DELETE");
