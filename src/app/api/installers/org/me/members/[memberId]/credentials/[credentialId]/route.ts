import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ memberId: string; credentialId: string }> };

export async function DELETE(_req: Request, ctx: Ctx) {
  const { memberId, credentialId } = await ctx.params;
  if (!UUID.test(memberId) || !UUID.test(credentialId)) return Response.json({ success: false, message: "Not found" }, { status: 404 });
  return forwardBackendJson(
    await backendAuthedFetch("installer", `/installer-org/me/members/${memberId}/credentials/${credentialId}`, { method: "DELETE" }),
  );
}
