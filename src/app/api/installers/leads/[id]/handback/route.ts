import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

type Ctx = { params: Promise<{ id: string }> };

/** Hand a customer to EasyLink Operations, after accepting the terms. */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return forwardBackendJson(await backendAuthedFetch("installer", `/leads/${encodeURIComponent(id)}/handback`, { method: "POST", body: await request.text() }));
}
