"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

type WhatsApp = { number: string | null; canReply: boolean; replyUntil: string | null } | null;
type Row = { id: string; name: string; email: string | null; phone: string | null; leadId: string | null; status: string; pageUrl: string | null; channel?: "web" | "whatsapp"; whatsapp?: WhatsApp; lastMessageAt: string; last: { author: string; body: string } | null; unread: boolean };
type Msg = { id: string; author: "visitor" | "staff" | "system"; name: string | null; body: string; at: string; delivery?: string | null; deliveryError?: string | null };
type Chat = Omit<Row, "last" | "unread" | "lastMessageAt"> & { messages: Msg[] };

const API = "/api/admin/cc/web-chat";
const when = (iso: string) => new Date(iso).toLocaleString("en-AU", { timeZone: "Australia/Sydney", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const TICK: Record<string, { t: string; label: string; cls: string }> = {
  sent: { t: "✓", label: "Sent", cls: "" },
  delivered: { t: "✓✓", label: "Delivered", cls: "" },
  read: { t: "✓✓", label: "Read", cls: "text-[#7DD3FC]" },
  failed: { t: "!", label: "Not delivered", cls: "text-[#FCA5A5]" },
};
const WaBadge = () => <span className="rounded bg-[#DCFCE7] px-1.5 py-0.5 text-[10.5px] font-bold text-[#166534]">WhatsApp</span>;
const btn = "rounded-[8px] border border-[#CBD5E1] bg-white px-3 py-1.5 text-[13px] font-semibold disabled:opacity-50";

/**
 * Ops: chats from the website's "Talk to a person" button and WhatsApp messages to
 * 02 9163 8128. Each is filed on the customer's lead. Website replies show in the
 * visitor's chat within seconds; WhatsApp replies go to their phone, and WhatsApp
 * allows them only within 24 hours of the customer's last message. Works on a phone.
 */
export function WebChatOps() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [status, setStatus] = useState<"open" | "closed" | "all">("open");
  const [channel, setChannel] = useState<"all" | "whatsapp" | "web">("all");
  const [chat, setChat] = useState<Chat | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const openId = useRef<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API}?status=${status}${channel === "all" ? "" : `&channel=${channel}`}`, { cache: "no-store" });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "Couldn't load chats");
      setRows(b.data);
    } catch (e) { setErr(e instanceof Error ? e.message : "Couldn't load chats"); }
  }, [status, channel]);

  const openChat = useCallback(async (id: string) => {
    openId.current = id;
    const r = await fetch(`${API}/${id}`, { cache: "no-store" });
    const b = await r.json().catch(() => ({}));
    if (r.ok && openId.current === id) setChat(b.data);
  }, []);

  // A link from the staff email (?chat=…) opens that conversation.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("chat");
    if (id && /^[0-9a-f-]{36}$/i.test(id)) void openChat(id);
  }, [openChat]);

  useEffect(() => {
    void load();
    const t = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void load();
      if (openId.current) void openChat(openId.current);
    }, 8000);
    return () => clearInterval(t);
  }, [load, openChat]);

  async function send() {
    if (!chat || !reply.trim()) return;
    setBusy(true);
    try {
      const r = await fetch(`${API}/${chat.id}/reply`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body: reply.trim() }) });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "Not sent");
      setChat(b.data);
      setReply("");
      setErr(null);
      void load();
    } catch (e) { setErr(e instanceof Error ? e.message : "Not sent"); } finally { setBusy(false); }
  }

  async function close() {
    if (!chat) return;
    setBusy(true);
    await fetch(`${API}/${chat.id}/close`, { method: "POST" }).catch(() => null);
    setBusy(false);
    setChat(null);
    openId.current = null;
    void load();
  }

  const unread = (rows ?? []).filter((r) => r.unread).length;
  return (
    <section aria-labelledby="wc-h" className="m-4 rounded-2xl border border-[#E3E8EF] bg-white p-4 sm:mx-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="wc-h" className="m-0 text-[17px] font-bold">Website &amp; WhatsApp chats {unread ? <span className="ml-1 rounded-full bg-[#DC2626] px-2 py-0.5 text-[12px] text-white">{unread} new</span> : null}</h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Channel">
          {([["all", "Both"], ["whatsapp", "WhatsApp"], ["web", "Website"]] as const).map(([c, label]) => (
            <button key={c} type="button" aria-pressed={channel === c} onClick={() => setChannel(c)} className={`rounded-full px-3 py-1 text-[12.5px] font-semibold ${channel === c ? "bg-[#166534] text-white" : "border border-[#CBD5E1] bg-white"}`}>{label}</button>
          ))}
        </div>
        <div className="flex gap-2" role="group" aria-label="Show">
          {(["open", "closed", "all"] as const).map((s) => (
            <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)} className={`rounded-full px-3 py-1 text-[12.5px] font-semibold ${status === s ? "bg-[#0F172A] text-white" : "border border-[#CBD5E1] bg-white"}`}>{s[0]!.toUpperCase() + s.slice(1)}</button>
          ))}
        </div>
      </div>
      <p className="m-0 mt-1 text-[13px] text-[#475569]">From the website&apos;s &quot;Talk to a person&quot; button, and WhatsApp messages to 02 9163 8128. Each is filed on the customer&apos;s lead. WhatsApp replies go to their phone and are allowed for 24 hours after their last message.</p>
      {err && <p role="alert" className="mt-2 flex items-start justify-between gap-2 rounded-lg bg-[#FEE2E2] px-3 py-2 text-[13px] text-[#7F1D1D]"><span>{err}</span><button type="button" className="font-bold" aria-label="Dismiss" onClick={() => setErr(null)}>×</button></p>}
      <div className="mt-3 grid gap-3 md:grid-cols-[320px_1fr]">
        <ul className={`m-0 max-h-[460px] list-none overflow-y-auto rounded-xl border border-[#E3E8EF] p-0 ${chat ? "hidden md:block" : ""}`}>
          {!rows && <li className="p-3 text-[13px] text-[#5B6B80]">Loading…</li>}
          {rows && rows.length === 0 && <li className="p-3 text-[13px] text-[#5B6B80]">No {status === "all" ? "" : status} chats.</li>}
          {(rows ?? []).map((r) => (
            <li key={r.id} className="border-t border-[#EEF1F7] first:border-t-0">
              <button type="button" onClick={() => void openChat(r.id)} className={`grid w-full gap-0.5 px-3 py-2.5 text-left text-[13px] ${chat?.id === r.id ? "bg-[#EFF6FF]" : "hover:bg-[#F8FAFC]"}`}>
                <span className={`flex items-center gap-1.5 ${r.unread ? "font-bold" : "font-semibold"}`}>{r.channel === "whatsapp" && <WaBadge />}<span className="truncate">{r.name}{r.unread ? " ●" : ""}</span></span>
                <span className="truncate text-[#475569]">{r.last?.body ?? ""}</span>
                <span className="text-[11.5px] text-[#5B6B80]">{when(r.lastMessageAt)}{r.status === "closed" ? " · closed" : ""}{r.whatsapp && !r.whatsapp.canReply ? " · 24h reply window ended" : ""}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className={`min-h-[320px] flex-col rounded-xl border border-[#E3E8EF] ${chat ? "flex" : "hidden md:flex"}`}>
          {!chat ? <p className="m-auto p-4 text-[13px] text-[#5B6B80]">Pick a chat to read and reply.</p> : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF1F7] px-3 py-2 text-[13px]">
                <span className="flex flex-wrap items-center gap-1.5">
                  <button type="button" className={`${btn} md:hidden`} onClick={() => { setChat(null); openId.current = null; }}>← Chats</button>
                  {chat.channel === "whatsapp" && <WaBadge />}
                  <strong>{chat.name}</strong>{chat.whatsapp?.number ? ` · ${chat.whatsapp.number}` : chat.phone ? ` · ${chat.phone}` : ""}{chat.email ? ` · ${chat.email}` : ""}{chat.pageUrl ? <span className="text-[#5B6B80]"> · from {chat.pageUrl}</span> : null}
                </span>
                <span className="flex gap-2">
                  {chat.leadId && <Link href={`/master/customers/${encodeURIComponent(chat.leadId)}`} className={btn}>Open lead</Link>}
                  {chat.status === "open" && <button type="button" className={btn} disabled={busy} onClick={close}>Close chat</button>}
                </span>
              </div>
              <div className="flex max-h-[340px] flex-1 flex-col gap-2 overflow-y-auto p-3">
                {chat.messages.map((m) => (
                  <div key={m.id} className={`max-w-[85%] rounded-xl px-3 py-2 text-[13px] ${m.author === "visitor" ? "mr-auto border border-[#E3E8EF] bg-white" : m.author === "system" ? "mx-auto bg-[#F1F5F9] text-[12px] text-[#475569]" : "ml-auto bg-[#1E3A8A] text-white"}`}>
                    <div className="mb-0.5 text-[11px] opacity-80">{m.author === "visitor" ? chat.name : m.name ?? "EasyLink"} · {when(m.at)}{m.author === "staff" && m.delivery && TICK[m.delivery] ? <span className={`ml-1 font-bold ${TICK[m.delivery]!.cls}`} title={m.deliveryError ?? TICK[m.delivery]!.label}>{TICK[m.delivery]!.t} {m.delivery === "failed" ? TICK.failed!.label : ""}</span> : null}</div>
                    <p className="m-0 whitespace-pre-wrap break-words">{m.body}</p>
                  </div>
                ))}
              </div>
              {chat.whatsapp && !chat.whatsapp.canReply ? (
                <p className="m-0 border-t border-[#EEF1F7] bg-[#FFFBEB] p-3 text-[13px] text-[#78350F]">WhatsApp only allows replies within 24 hours of the customer&apos;s last message{chat.whatsapp.replyUntil ? ` (that ended ${when(chat.whatsapp.replyUntil)})` : ""}. Call or SMS them instead; if they message again, you can reply here.</p>
              ) : (
              <div className="flex gap-2 border-t border-[#EEF1F7] p-2">
                <label className="sr-only" htmlFor="wc-reply">Reply</label>
                <textarea id="wc-reply" rows={2} maxLength={1500} value={reply} onChange={(e) => setReply(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} placeholder={chat.whatsapp ? `WhatsApp reply to ${chat.name}${chat.whatsapp.replyUntil ? ` (until ${when(chat.whatsapp.replyUntil)})` : ""}` : `Reply to ${chat.name}`} className="flex-1 rounded-[8px] border border-[#CBD5E1] px-3 py-2 text-[16px] md:text-[13px]" />
                <button type="button" className="rounded-[8px] bg-[#1E3A8A] px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50" disabled={busy || !reply.trim()} onClick={() => void send()}>Send</button>
              </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
