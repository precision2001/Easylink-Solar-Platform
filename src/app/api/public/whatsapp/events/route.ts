import { NextResponse } from "next/server";
import { buildBackendUrl } from "@/lib/customers/backend";

/**
 * Amazon SNS posts WhatsApp events here (topic easylink-whatsapp-events, from AWS End
 * User Messaging Social). The body is passed to the backend untouched; the backend
 * accepts only our topic with a valid SNS signature, so nothing here is trusted.
 */
export async function POST(request: Request) {
  const base = process.env.BACKEND_API_BASE_URL;
  if (!base) return NextResponse.json({ success: false }, { status: 503 });
  const body = await request.text();
  if (body.length > 512_000) return NextResponse.json({ success: false }, { status: 413 });
  try {
    const res = await fetch(buildBackendUrl(base, "/whatsapp/sns"), {
      method: "POST",
      headers: { "Content-Type": "text/plain; charset=utf-8" },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const json = await res.json().catch(() => ({}));
    return NextResponse.json(json, { status: res.status });
  } catch {
    // SNS retries on a 5xx, so a brief backend restart loses nothing.
    return NextResponse.json({ success: false }, { status: 502 });
  }
}
