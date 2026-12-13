import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Owner gives a team member a phone login on the business line. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-phone/me/seats", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ memberId: String(body?.memberId ?? "") }),
  }));
}
