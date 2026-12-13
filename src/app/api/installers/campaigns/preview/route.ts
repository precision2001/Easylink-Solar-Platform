import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Who would get a campaign, and why the rest wouldn't. */
export async function POST(req: Request) {
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-campaigns/preview", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: (await req.text()) || "{}",
  }));
}
