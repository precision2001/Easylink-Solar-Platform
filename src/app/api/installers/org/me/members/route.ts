import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Invite a team member. */
export async function POST(req: Request) {
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-org/me/members", { method: "POST", body: (await req.text()) || "{}" }));
}
