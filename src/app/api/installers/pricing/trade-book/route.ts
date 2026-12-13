import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** The Pricing Engine at installer trade price, with stock (no EasyLink cost or suppliers). */
export async function GET() {
  return forwardBackendJson(await backendAuthedFetch("installer", "/pricing/trade-book"));
}
