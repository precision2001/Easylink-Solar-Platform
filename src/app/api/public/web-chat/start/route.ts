import { after } from "next/server";
import { cookies } from "next/headers";
import { emitAiEvents, VISITOR_COOKIE } from "@/lib/server/ai-platform";
import { relayWebChat } from "@/lib/server/web-chat-relay";

/** Start a website chat with the EasyLink team. The AI platform hears about it to triage the lead. */
export async function POST(request: Request) {
  const res = await relayWebChat(request, "/start", "POST");
  if (res.status === 201) {
    const data = ((await res.clone().json().catch(() => ({}))) as { data?: { leadId?: string } }).data;
    const visitor = (await cookies()).get(VISITOR_COOKIE)?.value;
    if (data?.leadId) after(() => emitAiEvents(null, [{ type: "widget.message_sent", subject: { type: "lead", id: data.leadId! }, data: { channel: "web_chat", started: true } }], visitor));
  }
  return res;
}
