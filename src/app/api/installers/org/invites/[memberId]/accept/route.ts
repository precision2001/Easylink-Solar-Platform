import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

type Ctx = { params: Promise<{ memberId: string }> };

/** Join the business that invited me. */
export async function POST(_request: Request, ctx: Ctx) {
  const { memberId } = await ctx.params;
  return forwardBackendJson(await backendAuthedFetch("installer", `/installer-org/invites/${encodeURIComponent(memberId)}/accept`, { method: "POST", body: "{}" }));
}
