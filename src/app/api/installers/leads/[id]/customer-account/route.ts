import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

type Ctx = { params: Promise<{ id: string }> };

/** Gives one of the installer's leads its customer account (needed before files can be kept for it). */
export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const res = await backendAuthedFetch("installer", `/leads/${encodeURIComponent(id)}/customer-account`, {
    method: "POST",
    body: await request.text(),
  });
  return forwardBackendJson(res);
}
