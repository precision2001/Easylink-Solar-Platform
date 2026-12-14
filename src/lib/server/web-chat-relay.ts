import { NextResponse } from "next/server";
import { buildBackendUrl } from "@/lib/customers/backend";

/**
 * Website chat relay to the backend's public chat endpoints. The backend limits
 * each visitor by their address, so it is passed on (nginx sets X-Real-IP).
 * The visitor's chat token travels in X-Chat-Token and is never logged here.
 */
const CLIENT_IP_HEADER = "x-easylink-client-ip";

export async function relayWebChat(request: Request, path: string, method: "GET" | "POST"): Promise<NextResponse> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const ip = request.headers.get("x-real-ip")?.trim();
  if (ip) headers[CLIENT_IP_HEADER] = ip;
  const token = request.headers.get("x-chat-token");
  if (token) headers["x-chat-token"] = token.slice(0, 100);
  let body: string | undefined;
  if (method === "POST") {
    body = (await request.text()).slice(0, 20_000);
    headers["Content-Type"] = "application/json";
  }
  const base = process.env.BACKEND_API_BASE_URL;
  if (!base) return NextResponse.json({ success: false, message: "Chat is not set up on this server." }, { status: 503 });
  try {
    const res = await fetch(buildBackendUrl(base, `/web-chat/public${path}`), { method, headers, body, cache: "no-store", signal: AbortSignal.timeout(15_000) });
    const json = await res.json().catch(() => ({}));
    return NextResponse.json(json, { status: res.status });
  } catch {
    return NextResponse.json({ success: false, message: "Chat is unavailable just now. Please try again shortly." }, { status: 502 });
  }
}
