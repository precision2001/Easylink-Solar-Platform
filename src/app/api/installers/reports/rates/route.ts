import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

export async function GET() {
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-reports/rates"));
}

export async function PUT(req: Request) {
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-reports/rates", { method: "PUT", body: (await req.text()) || "{}" }));
}
