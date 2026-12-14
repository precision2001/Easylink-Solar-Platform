import { NextResponse } from "next/server";
import { buildBackendUrl } from "@/lib/customers/backend";

/**
 * Read-only promotion check for signed-out installer checkout.
 * No session cookie is sent. The paid checkout call still re-checks the code.
 */
export async function POST(request: Request) {
  const backendBaseUrl = process.env.BACKEND_API_BASE_URL;
  if (!backendBaseUrl) {
    return NextResponse.json(
      { success: false, message: "Promo check is unavailable." },
      { status: 503 },
    );
  }

  let body = "";
  try {
    body = await request.text();
  } catch {
    return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
  }

  try {
    const res = await fetch(buildBackendUrl(backendBaseUrl, "/memberships/promo/validate"), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body,
      cache: "no-store",
    });
    const text = await res.text();
    return new NextResponse(text || "{}", {
      status: res.status,
      headers: { "Content-Type": res.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json(
      { success: false, message: "Promo check is unavailable." },
      { status: 502 },
    );
  }
}
