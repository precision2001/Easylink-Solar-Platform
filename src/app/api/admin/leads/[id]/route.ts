import {
  backendAuthedFetch,
  forwardBackendJson,
} from "@/lib/server/backend-authed-fetch";

type Ctx = { params: Promise<{ id: string }> };

/** The leads table's Delete lead button: removes the lead for good (admin only; the backend checks the role). */
export async function DELETE(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const res = await backendAuthedFetch("admin", `/leads/${encodeURIComponent(id)}`, { method: "DELETE" });
  return forwardBackendJson(res);
}

/** The record's Project type picker. Only the project type is passed on, so this can't edit anything else on the lead. */
export async function PATCH(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => ({}))) as { projectType?: unknown };
  const projectType = typeof body.projectType === "string" && body.projectType ? body.projectType : null;
  const res = await backendAuthedFetch("admin", `/leads/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectType }),
  });
  return forwardBackendJson(res);
}
