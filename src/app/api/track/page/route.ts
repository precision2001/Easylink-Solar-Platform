import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** The signed-in customer's page. The backend decides whether consent allows storing it. */
export async function POST(request: Request) {
  const body = await request.text();
  return forwardBackendJson(
    await backendAuthedFetch("customer", "/track/page", { method: "POST", body, headers: { "Content-Type": "application/json" } }),
  );
}
