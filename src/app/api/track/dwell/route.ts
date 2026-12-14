import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";
import { clientIpHeader } from "@/lib/tracking/beacon";

/** Time spent on the customer's own quote. The address is forwarded only so the backend can hash it. */
export async function POST(request: Request) {
  const raw = (await request.json().catch(() => null)) as { quoteId?: unknown; seconds?: unknown } | null;
  const quoteId = typeof raw?.quoteId === "string" ? raw.quoteId : "";
  const seconds = typeof raw?.seconds === "number" ? raw.seconds : 0;
  if (!quoteId) return Response.json({ message: "Missing quote." }, { status: 400 });
  return forwardBackendJson(
    await backendAuthedFetch("customer", `/track/quotes/${encodeURIComponent(quoteId)}/dwell`, {
      method: "POST",
      body: JSON.stringify({ seconds }),
      headers: { "Content-Type": "application/json", ...clientIpHeader(request.headers.get("x-real-ip")) },
    }),
  );
}
