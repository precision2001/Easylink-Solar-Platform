import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

type Ctx = { params: Promise<{ memberId: string }> };

/** Send the invitation email again. */
export async function POST(_request: Request, ctx: Ctx) {
  const { memberId } = await ctx.params;
  return forwardBackendJson(await backendAuthedFetch("installer", `/installer-org/me/members/${encodeURIComponent(memberId)}/invite`, { method: "POST", body: "{}" }));
}
