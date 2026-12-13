import { NextResponse } from "next/server";
import { backendAuthedFetch } from "@/lib/server/backend-authed-fetch";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ rctiId: string }> };

/** The printable RCTI page (print, then Save as PDF). */
export async function GET(_req: Request, ctx: Ctx) {
  const { rctiId } = await ctx.params;
  if (!UUID.test(rctiId)) return new NextResponse("Not found", { status: 404 });
  const res = await backendAuthedFetch("installer", `/installer-transactions/rctis/${rctiId}/document`, { headers: { Accept: "text/html" } });
  if (res instanceof NextResponse) return res;
  return new NextResponse(await res.text(), {
    status: res.status,
    headers: { "Content-Type": res.ok ? "text/html; charset=utf-8" : "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
