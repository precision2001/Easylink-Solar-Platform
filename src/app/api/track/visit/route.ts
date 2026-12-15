import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { buildBackendUrl } from "@/lib/customers/backend";
import { VISITOR_COOKIE } from "@/lib/server/ai-platform";
import { beaconPath, clientIpHeader, typedAuPostcode } from "@/lib/tracking/beacon";

/**
 * A public page view. Stored only when the caller sends consent: true.
 * The visitor id is the existing first-party cookie, read here because it is httpOnly.
 */
export async function POST(request: Request) {
  const base = process.env.BACKEND_API_BASE_URL;
  if (!base) return NextResponse.json({ success: false, message: "Not configured." }, { status: 500 });
  const raw = (await request.json().catch(() => null)) as { path?: unknown; consent?: unknown; source?: unknown; referrer?: unknown; postcode?: unknown } | null;
  if (raw?.consent !== true) return NextResponse.json({ success: true, data: { recorded: false, reason: "consent" } });
  const path = beaconPath(typeof raw.path === "string" ? raw.path : "");
  const visitorId = (await cookies()).get(VISITOR_COOKIE)?.value;
  if (!path || !visitorId) return NextResponse.json({ success: true, data: { recorded: false, reason: "visitor" } });
  const source = typeof raw.source === "string" ? raw.source.trim().slice(0, 80) : "";
  const referrer = typeof raw.referrer === "string" ? raw.referrer.trim().slice(0, 160) : "";
  const postcode = typedAuPostcode(typeof raw.postcode === "string" ? raw.postcode : null);
  const res = await fetch(buildBackendUrl(base, "/track/visit"), {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json", Accept: "application/json", ...clientIpHeader(request.headers.get("x-real-ip")) },
    body: JSON.stringify({ path, visitorId, consent: true, ...(source ? { source } : {}), ...(referrer ? { referrer } : {}), ...(postcode ? { postcode } : {}) }),
  });
  const json = await res.json().catch(() => ({ success: false }));
  return NextResponse.json(json, { status: res.status });
}
