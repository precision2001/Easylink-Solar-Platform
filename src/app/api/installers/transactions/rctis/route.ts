import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** RCTIs: the agreement, what's missing, and every RCTI issued for this business. */
export async function GET() {
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-transactions/rctis"));
}
