import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ memberId: string }> };
const bad = () => Response.json({ success: false, message: "Not found" }, { status: 404 });

export async function PATCH(req: Request, ctx: Ctx) {
  const { memberId } = await ctx.params;
  if (!UUID.test(memberId)) return bad();
  return forwardBackendJson(await backendAuthedFetch("installer", `/installer-org/me/members/${memberId}`, { method: "PATCH", body: (await req.text()) || "{}" }));
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const { memberId } = await ctx.params;
  if (!UUID.test(memberId)) return bad();
  return forwardBackendJson(await backendAuthedFetch("installer", `/installer-org/me/members/${memberId}`, { method: "DELETE" }));
}
