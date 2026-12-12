import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ memberId: string }> };

/** Add or change a licence or accreditation. */
export async function PUT(req: Request, ctx: Ctx) {
  const { memberId } = await ctx.params;
  if (!UUID.test(memberId)) return Response.json({ success: false, message: "Not found" }, { status: 404 });
  return forwardBackendJson(
    await backendAuthedFetch("installer", `/installer-org/me/members/${memberId}/credentials`, { method: "PUT", body: (await req.text()) || "{}" }),
  );
}
