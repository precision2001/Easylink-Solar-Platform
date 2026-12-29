import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

type Ctx = { params: Promise<{ eventId: string }> };

/** Put a removed document back. */
export async function POST(_request: Request, ctx: Ctx) {
  const { eventId } = await ctx.params;
  return forwardBackendJson(await backendAuthedFetch("installer", `/installer-customer-documents/history/${encodeURIComponent(eventId)}/restore`, { method: "POST", body: "{}" }));
}
