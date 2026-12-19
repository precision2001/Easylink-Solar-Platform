import { relay } from "@/lib/server/power-bill-relay";

/** The optional meter change step on a job (C31, C32): Ops acts, installers see it and can ask for documents. */
type Ctx = { params: Promise<{ portal: string; path: string[] }> };

export async function GET(request: Request, ctx: Ctx) {
  const { portal, path } = await ctx.params;
  return relay(request, "meter-change", portal, path, ["installer", "admin"]);
}

export async function POST(request: Request, ctx: Ctx) {
  const { portal, path } = await ctx.params;
  return relay(request, "meter-change", portal, path, ["installer", "admin"]);
}
