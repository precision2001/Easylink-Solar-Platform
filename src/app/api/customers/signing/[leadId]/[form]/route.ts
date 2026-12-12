import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FORMS = new Set(["stc_solar", "stc_battery"]);
type Ctx = { params: Promise<{ leadId: string; form: string }> };

/** The customer signs an STC assignment form by typing their name and agreeing. */
export async function POST(req: Request, ctx: Ctx) {
  const { leadId, form } = await ctx.params;
  if (!UUID.test(leadId) || !FORMS.has(form)) {
    return Response.json({ success: false, message: "Not found" }, { status: 404 });
  }
  const body = (await req.text()) || "{}";
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwardBackendJson(
    await backendAuthedFetch("customer", `/customer-signing/${leadId}/${form}`, {
      method: "POST",
      body,
      headers: ip ? { "X-Forwarded-For": ip } : undefined,
    }),
  );
}
