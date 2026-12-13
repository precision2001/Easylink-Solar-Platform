import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Owner accepts the RCTI agreement. */
export async function POST() {
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-transactions/rctis/agreement", { method: "POST" }));
}

/** Owner ends the RCTI agreement. */
export async function DELETE() {
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-transactions/rctis/agreement", { method: "DELETE" }));
}
