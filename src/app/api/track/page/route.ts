import { cookies } from "next/headers";
import { VISITOR_COOKIE } from "@/lib/server/ai-platform";
import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";
import { clientIpHeader, typedAuPostcode } from "@/lib/tracking/beacon";

/** The signed-in customer's page, with the first-party visitor id and a hashable address. */
export async function POST(request: Request) {
  const raw = (await request.json().catch(() => null)) as { path?: unknown; postcode?: unknown } | null;
  const visitorId = (await cookies()).get(VISITOR_COOKIE)?.value;
  const postcode = typedAuPostcode(typeof raw?.postcode === "string" ? raw.postcode : null);
  const body = JSON.stringify({
    path: typeof raw?.path === "string" ? raw.path : "",
    ...(visitorId ? { visitorId } : {}),
    ...(postcode ? { postcode } : {}),
  });
  return forwardBackendJson(
    await backendAuthedFetch("customer", "/track/page", {
      method: "POST",
      body,
      headers: { "Content-Type": "application/json", ...clientIpHeader(request.headers.get("x-real-ip")) },
    }),
  );
}
