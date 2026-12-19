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
  return forwardBackendJson(await backendAuthedFetch("admin", `/drill/${path.join("/")}${qs ? `?${qs}` : ""}`));
}

/** Saving sales settings (stage chances, quarter target). Staff only; checked again on the backend. */
export async function PUT(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  if (path.join("/") !== "settings") return NextResponse.json({ message: "Not found." }, { status: 404 });
  const body = await req.text();
  if (body.length > 4000) return NextResponse.json({ message: "Too large." }, { status: 413 });
  return forwardBackendJson(await backendAuthedFetch("admin", "/drill/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body }));
}
