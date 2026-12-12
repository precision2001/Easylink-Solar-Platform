import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Transactions & audit: deposits, payments, refunds and payouts. Read-only. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const keep = new URLSearchParams();
  for (const k of ["type", "from", "to"]) {
    const v = q.get(k);
    if (v) keep.set(k, v);
  }
  const qs = keep.toString();
  return forwardBackendJson(await backendAuthedFetch("installer", `/installer-transactions${qs ? `?${qs}` : ""}`));
}
