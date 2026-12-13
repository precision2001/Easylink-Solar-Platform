import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Sales report for the installer's business. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const keep = new URLSearchParams();
  for (const k of ["from", "to"]) {
    const v = q.get(k);
    if (v) keep.set(k, v);
  }
  const qs = keep.toString();
  return forwardBackendJson(await backendAuthedFetch("installer", `/installer-reports/sales${qs ? `?${qs}` : ""}`));
}
