import { buildBackendUrl } from "@/lib/customers/backend";
import { clientIpHeader } from "@/lib/tracking/beacon";

/** Forwards a quote-email click. The address is sent once, for the backend to hash, and is not logged here. */
export async function GET(request: Request) {
  const base = process.env.BACKEND_API_BASE_URL;
  if (!base) return new Response("Not configured", { status: 500 });
  const token = new URL(request.url).searchParams.get("t") ?? "";
  const url = buildBackendUrl(base, `/track/click?t=${encodeURIComponent(token)}`);
  const res = await fetch(url, {
    redirect: "manual",
    cache: "no-store",
    headers: clientIpHeader(request.headers.get("x-real-ip")),
  });
  const loc = res.headers.get("location");
  if (res.status >= 300 && res.status < 400 && loc) return Response.redirect(loc, 302);
  return new Response("This link is not valid.", { status: 400 });
}
