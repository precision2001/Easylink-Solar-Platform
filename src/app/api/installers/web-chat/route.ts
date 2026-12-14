import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Website chats on the installer's own jobs (read-only, for the Inbox). */
export async function GET() {
  return forwardBackendJson(await backendAuthedFetch("installer", "/web-chat/mine"));
}
