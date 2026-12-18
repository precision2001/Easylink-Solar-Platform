import { NextResponse } from "next/server";
import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Drill-through: the records behind a figure, level by level. The backend checks who may see each level. */
export async function GET(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  if (!path.length || path.length > 3 || !path.every((s) => /^[A-Za-z0-9_-]{1,64}$/.test(s))) {
    return NextResponse.json({ message: "Bad record address." }, { status: 400 });
  }
  const q = new URL(req.url).searchParams;
  const keep = new URLSearchParams();
  for (const k of ["ids", "month"]) {
    const v = q.get(k);
    if (v) keep.set(k, v);
  }
  const qs = keep.toString();
  return forwardBackendJson(await backendAuthedFetch("installer", `/drill/${path.join("/")}${qs ? `?${qs}` : ""}`));
}
