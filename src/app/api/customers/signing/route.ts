import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** STC forms the signed-in customer can sign, and the ones already signed. */
export async function GET() {
  return forwardBackendJson(await backendAuthedFetch("customer", "/customer-signing"));
}
