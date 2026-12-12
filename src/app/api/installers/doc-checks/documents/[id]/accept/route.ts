import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ id: string }> };

/** Accept a document despite the AI's findings. The backend logs who and why. */
export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ success: false, message: "Not found" }, { status: 404 });
  const body = (await req.text()) || "{}";
  return forwardBackendJson(
    await backendAuthedFetch("installer", `/doc-checks/documents/${id}/accept`, { method: "POST", body }),
  );
}
