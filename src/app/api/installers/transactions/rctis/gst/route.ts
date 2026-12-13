import { backendAuthedFetch, forwardBackendJson } from "@/lib/server/backend-authed-fetch";

/** Owner says whether the business is registered for GST. */
export async function PUT(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (typeof body?.gstRegistered !== "boolean") return Response.json({ success: false, message: "Choose yes or no" }, { status: 400 });
  return forwardBackendJson(await backendAuthedFetch("installer", "/installer-transactions/rctis/gst", {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ gstRegistered: body.gstRegistered }),
  }));
}
