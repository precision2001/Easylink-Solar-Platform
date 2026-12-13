import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Your email and SMS campaigns. */
export async function GET() {
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-campaigns"));
}

export async function POST(req: Request) {
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-campaigns", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: (await req.text()) || "{}",
  }));
}
