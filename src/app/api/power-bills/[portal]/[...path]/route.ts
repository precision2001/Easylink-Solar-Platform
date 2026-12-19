import { relay } from "@/lib/server/power-bill-relay";

/** Power bills for a job, with the portal's session (customer, installer or Ops). */
type Ctx = { params: Promise<{ portal: string; path: string[] }> };

export async function GET(request: Request, ctx: Ctx) {
  const { portal, path } = await ctx.params;
  return relay(request, "power-bills", portal, path, ["customer", "installer", "admin"]);
}

export async function POST(request: Request, ctx: Ctx) {
  const { portal, path } = await ctx.params;
  return relay(request, "power-bills", portal, path, ["customer", "installer", "admin"]);
}
