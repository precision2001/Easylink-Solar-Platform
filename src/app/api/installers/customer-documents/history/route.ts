import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Who added, removed or put back each document for a customer. */
export async function GET(request: Request) {
  const customerId = new URL(request.url).searchParams.get("customerId") ?? "";
  return forwardBackendJson(await backendAuthedFetch("installer", `/installer-customer-documents/history?customerId=${encodeURIComponent(customerId)}`));
}
