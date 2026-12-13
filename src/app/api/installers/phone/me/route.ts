import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** The business's phone line, its status and who has a phone login. */
export async function GET() {
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-phone/me"));
}
