import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Newest clicks, quote opens and calls across leads. */
export async function GET() {
  return forwardBackendJson(await backendAuthedFetch("admin", "/leads/signals/feed", { cache: "no-store" }));
}
