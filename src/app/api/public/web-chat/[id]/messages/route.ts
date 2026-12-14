import { relayWebChat } from "@/lib/server/web-chat-relay";

type Ctx = { params: Promise<{ id: string }> };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The visitor's chat: read new messages (?after=) and send one. */
export async function GET(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ message: "Not found" }, { status: 404 });
  const after = new URL(request.url).searchParams.get("after");
  return relayWebChat(request, `/${id}/messages${after ? `?after=${encodeURIComponent(after)}` : ""}`, "GET");
}

export async function POST(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ message: "Not found" }, { status: 404 });
  return relayWebChat(request, `/${id}/messages`, "POST");
}
