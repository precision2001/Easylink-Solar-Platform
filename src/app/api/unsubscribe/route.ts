import { NextResponse } from "next/server";
import { forwardBackendJson } from "@/lib/server/backend-authed-fetch";
import { backendPublicFetch } from "@/lib/server/orders-proxy";

/** Public: the unsubscribe link in campaign emails and texts. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const token = typeof body?.token === "string" ? body.token.slice(0, 300) : "";
  if (!token) return NextResponse.json({ message: "Missing link." }, { status: 400 });
  return forwardBackendJson(await backendPublicFetch("/installer-campaigns/unsubscribe", { method: "POST", body: JSON.stringify({ token }) }));
}
