import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** The installer's business, team and licences. */
export async function GET() {
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-org/me"));
}

export async function PUT(req: Request) {
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-org/me", { method: "PUT", body: (await req.text()) || "{}" }));
}
