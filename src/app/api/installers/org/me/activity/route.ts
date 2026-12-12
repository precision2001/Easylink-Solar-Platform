import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Activity log for the installer's business. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const keep = new URLSearchParams();
  for (const k of ["take", "before"]) {
    const v = q.get(k);
    if (v) keep.set(k, v);
  }
  const qs = keep.toString();
  return forwardBackendJson(await backendAuthedFetch("installer", `/installer-org/me/activity${qs ? `?${qs}` : ""}`));
}
