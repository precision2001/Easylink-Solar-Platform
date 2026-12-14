import { buildBackendUrl } from "@/lib/customers/backend";

/** Forwards a quote-email click to the backend. The browser's IP is not copied onto the request. */
export async function GET(request: Request) {
  const base = process.env.BACKEND_API_BASE_URL;
  if (!base) return new Response("Not configured", { status: 500 });
  const token = new URL(request.url).searchParams.get("t") ?? "";
  const url = buildBackendUrl(base, `/track/click?t=${encodeURIComponent(token)}`);
  const res = await fetch(url, { redirect: "manual", cache: "no-store" });
  const loc = res.headers.get("location");
  if (res.status >= 300 && res.status < 400 && loc) return Response.redirect(loc, 302);
  return new Response("This link is not valid.", { status: 400 });
}
