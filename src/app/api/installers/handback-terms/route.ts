import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** The hand over terms an installer reads and accepts. */
export async function GET() {
  return forwardBackendJson(await backendAuthedFetch("installer", "/leads/handback/terms"));
}
