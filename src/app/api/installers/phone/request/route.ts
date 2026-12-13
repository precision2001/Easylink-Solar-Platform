import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Owner asks EasyLink for a phone number in an area. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-phone/me/request", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ areaCode: String(body?.areaCode ?? "") }),
  }));
}
