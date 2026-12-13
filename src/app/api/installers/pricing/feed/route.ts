import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Every Pricing Engine item at installer trade price, as one list (kit ordering). */
export async function GET() {
  return forwardBackendJson(await backendAuthedFetch("installer", "/pricing/feed"));
}
