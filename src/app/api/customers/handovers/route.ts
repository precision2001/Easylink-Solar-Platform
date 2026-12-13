import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Handover packs shared with the signed-in customer. */
export async function GET() {
  return forwardBackendJson(await backendAuthedFetch("customer", "/job-paperwork/customer/handovers"));
}
