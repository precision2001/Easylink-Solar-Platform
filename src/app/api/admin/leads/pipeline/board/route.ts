import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Open leads grouped by stage for the pipeline board. */
export async function GET(request: Request) {
  // perStage (1-200) loads more cards per stage, for the stage rail view.
  const per = Number.parseInt(new URL(request.url).searchParams.get("perStage") ?? "", 10);
  const qs = Number.isFinite(per) ? `?perStage=${Math.min(200, Math.max(1, per))}` : "";
  return forwardBackendJson(await backendAuthedFetch("admin", `/leads/pipeline/board${qs}`));
}
