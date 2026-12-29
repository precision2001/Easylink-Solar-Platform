import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Which required documents are missing, expired or running out. */
export async function GET() {
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-org/me/compliance"));
}
