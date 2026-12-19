import { NextResponse } from "next/server";
import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";
import { buildBackendUrl } from "@/lib/customers/backend";
import { clientIpFrom, createRateLimiter, isSameOriginRequest } from "@/lib/server/rate-limit";
import { signedInPortals } from "@/lib/server/power-bill-relay";

/** Easylink AI reads an uploaded bill. Signed-in people use their session; designer visitors are limited per IP. */
const visitorLimit = createRateLimiter({ limit: 6, windowMs: 60 * 60 * 1000 });

export async function POST(request: Request) {
  if (!isSameOriginRequest(request.headers, request.url)) return NextResponse.json({ message: "Not allowed." }, { status: 403 });
  let body: { fileUrl?: unknown };
  try {
    body = (await request.json()) as { fileUrl?: unknown };
  } catch {
    return NextResponse.json({ message: "Invalid request." }, { status: 400 });
  }
  const fileUrl = typeof body.fileUrl === "string" ? body.fileUrl : "";
  if (!/^\/api\/files\/chat\/[A-Za-z0-9._-]+$/.test(fileUrl)) return NextResponse.json({ message: "Upload the bill first." }, { status: 400 });

  const portals = await signedInPortals();
  if (portals.length) {
    const res = await backendAuthedFetch(portals[0]!, "/power-bills/read", { method: "POST", body: JSON.stringify({ fileUrl }) });
    return forwardBackendJson(res);
  }
  const ip = clientIpFrom(request.headers);
  if (!visitorLimit.check(`bill-read:${ip}`).allowed) {
    return NextResponse.json({ message: "Too many bills read from here. Please type the figures instead." }, { status: 429 });
  }
  const base = process.env.BACKEND_API_BASE_URL;
  if (!base) return NextResponse.json({ message: "Bill reading is not available right now." }, { status: 503 });
  try {
    const res = await fetch(buildBackendUrl(base, "/power-bills/read-public"), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", ...(ip !== "unknown" ? { "x-easylink-client-ip": ip } : {}) },
      body: JSON.stringify({ fileUrl }),
      cache: "no-store",
    });
    return new NextResponse(await res.text(), { status: res.status, headers: { "Content-Type": "application/json" } });
  } catch {
    return NextResponse.json({ message: "Bill reading is not available right now." }, { status: 502 });
  }
}
