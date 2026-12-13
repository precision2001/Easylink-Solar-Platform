import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Where and when the business works: base, radius, job types, weekly capacity, time off. */
export async function GET() {
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-org/me/work-settings"));
}

export async function PUT(req: Request) {
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-org/me/work-settings", {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: (await req.text()) || "{}",
  }));
}
