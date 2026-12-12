import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ paymentId: string }> };

/** Who did what, and when, for one payment. */
export async function GET(_req: Request, ctx: Ctx) {
  const { paymentId } = await ctx.params;
  if (!UUID.test(paymentId)) return Response.json({ success: false, message: "Not found" }, { status: 404 });
  return forwardBackendJson(await backendAuthedFetch("installer", `/installer-transactions/${paymentId}/audit`));
}
