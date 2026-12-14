import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Ops Signals command: live visitors, activity, campaigns, heat. Admin session only. */
export async function GET(request: Request) {
  const query = new URL(request.url).search;
  return forwardBackendJson(await backendAuthedFetch("admin", `/leads/signals/command${query}`, { cache: "no-store" }));
}
