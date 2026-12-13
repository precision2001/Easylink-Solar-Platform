import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

export async function GET() {
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-org/me/notifications"));
}

export async function PUT(req: Request) {
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-org/me/notifications", { method: "PUT", body: (await req.text()) || "{}" }));
}
