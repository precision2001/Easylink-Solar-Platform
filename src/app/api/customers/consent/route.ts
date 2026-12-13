import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

export async function GET() {
  return forwardBackendJson(await backendAuthedFetch("customer", "/customer-consent"));
}

export async function PUT(req: Request) {
  return forwardBackendJson(await backendAuthedFetch("customer", "/customer-consent", { method: "PUT", body: (await req.text()) || "{}" }));
}
