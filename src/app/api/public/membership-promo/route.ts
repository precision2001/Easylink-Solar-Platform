import { NextResponse } from "next/server";
import { publicPromoLimiter, quotePublicPromo } from "@/lib/installers/public-promo";
import { clientIpFrom, isSameOriginRequest } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

/**
 * Signed-out installer checkout. The backend's `/memberships/promo/validate`
 * requires a login token, so this route answers itself: no cookie, no bearer
 * token, and only the fields the price summary needs.
 */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request.headers, request.url)) {
    return NextResponse.json({ message: "Forbidden." }, { status: 403 });
  }

  const limit = publicPromoLimiter.check(clientIpFrom(request.headers));
  if (!limit.allowed) {
    return NextResponse.json(
      { message: "Too many promotion checks. Please try again shortly." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.max(1, Math.ceil(limit.retryAfterMs / 1000))) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
  }
  const record = body && typeof body === "object" ? (body as { code?: unknown; level?: unknown }) : {};
  const quoted = quotePublicPromo({ code: record.code, level: record.level });
  return NextResponse.json(quoted.body, { status: quoted.status });
}
