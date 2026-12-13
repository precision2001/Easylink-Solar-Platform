import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** The installer's AI assistant: flagged documents, AI checks done and the decision log. */
export async function GET() {
  return forwardBackendJson(await backendAuthedFetch("installer", "/doc-checks/assistant"));
}
