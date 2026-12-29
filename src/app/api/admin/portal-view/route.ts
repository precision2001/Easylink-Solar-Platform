import { NextResponse } from "next/server";
import { cookieBaseOptions } from "@/lib/auth/customer-cookies";
import { VIEW_INFO_COOKIE, VIEW_INFO_MAX_AGE, VIEW_TOKEN_COOKIE, VIEW_TOKEN_MAX_AGE } from "@/lib/auth/portal-view";
import { backendAuthedFetch } from "@/lib/server/backend-authed-fetch";

/** Start viewing an installer's portal (view only, 30 minutes, recorded by the server). */
export async function POST(req: Request) {
  const { id, reason } = (await req.json().catch(() => ({}))) as { id?: unknown; reason?: unknown };
  if (typeof id !== "string" || typeof reason !== "string") return NextResponse.json({ message: "Choose an installer and give a reason." }, { status: 400 });
  const res = await backendAuthedFetch("admin", `/installer-admin/${encodeURIComponent(id)}/view`, { method: "POST", body: JSON.stringify({ reason }) });
  const body = (await res.json().catch(() => ({}))) as { message?: string; data?: { token: string; name: string; until: string } };
  if (!res.ok || !body.data) return NextResponse.json({ message: body.message || "That didn't work. Try again." }, { status: res.ok ? 502 : res.status });
  // The token stays in an httpOnly cookie; the page never sees it.
  const out = NextResponse.json({ data: { ok: true } });
  const base = cookieBaseOptions();
  out.cookies.set(VIEW_TOKEN_COOKIE, body.data.token, { ...base, maxAge: VIEW_TOKEN_MAX_AGE });
  out.cookies.set(VIEW_INFO_COOKIE, JSON.stringify({ name: body.data.name, until: body.data.until }), { ...base, httpOnly: false, maxAge: VIEW_INFO_MAX_AGE });
  return out;
}

/** Stop viewing. */
export async function DELETE() {
  const out = NextResponse.json({ data: { ok: true } });
  const base = cookieBaseOptions();
  out.cookies.set(VIEW_TOKEN_COOKIE, "", { ...base, maxAge: 0 });
  out.cookies.set(VIEW_INFO_COOKIE, "", { ...base, httpOnly: false, maxAge: 0 });
  return out;
}
