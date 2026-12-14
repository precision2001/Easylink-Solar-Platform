"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

type Row = { id: string; name: string; email: string | null; phone: string | null; leadId: string | null; status: string; pageUrl: string | null; lastMessageAt: string; last: { author: string; body: string } | null; unread: boolean };
type Msg = { id: string; author: "visitor" | "staff" | "system"; name: string | null; body: string; at: string };
type Chat = Omit<Row, "last" | "unread" | "lastMessageAt"> & { messages: Msg[] };

const API = "/api/admin/cc/web-chat";
const when = (iso: string) => new Date(iso).toLocaleString("en-AU", { timeZone: "Australia/Sydney", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const btn = "rounded-[8px] border border-[#CBD5E1] bg-white px-3 py-1.5 text-[13px] font-semibold disabled:opacity-50";

/**
 * Ops: chats started from the website's "Talk to a person" button. Each is filed
 * on the visitor's lead. Replies show in the visitor's chat within a few seconds.
 */
export function WebChatOps() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [status, setStatus] = useState<"open" | "closed" | "all">("open");
  const [chat, setChat] = useState<Chat | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const openId = useRef<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API}?status=${status}`, { cache: "no-store" });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "Couldn't load website chats");
      setRows(b.data);
      setErr(null);
    } catch (e) { setErr(e instanceof Error ? e.message : "Couldn't load website chats"); }
  }, [status]);

  const openChat = useCallback(async (id: string) => {
    openId.current = id;
    const r = await fetch(`${API}/${id}`, { cache: "no-store" });
    const b = await r.json().catch(() => ({}));
    if (r.ok && openId.current === id) setChat(b.data);
  }, []);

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
        <h2 id="wc-h" className="m-0 text-[17px] font-bold">Website chats {unread ? <span className="ml-1 rounded-full bg-[#DC2626] px-2 py-0.5 text-[12px] text-white">{unread} new</span> : null}</h2>
        <div className="flex gap-2" role="group" aria-label="Show">
          {(["open", "closed", "all"] as const).map((s) => (
            <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)} className={`rounded-full px-3 py-1 text-[12.5px] font-semibold ${status === s ? "bg-[#0F172A] text-white" : "border border-[#CBD5E1] bg-white"}`}>{s[0]!.toUpperCase() + s.slice(1)}</button>
          ))}
        </div>
      </div>
      <p className="m-0 mt-1 text-[13px] text-[#475569]">From the website&apos;s &quot;Talk to a person&quot; button. Each chat is filed on the visitor&apos;s lead; your reply shows in their chat within seconds.</p>
      {err && <p role="alert" className="mt-2 rounded-lg bg-[#FEE2E2] px-3 py-2 text-[13px] text-[#7F1D1D]">{err}</p>}
      <div className="mt-3 grid gap-3 md:grid-cols-[320px_1fr]">
        <ul className="m-0 max-h-[460px] list-none overflow-y-auto rounded-xl border border-[#E3E8EF] p-0">
          {!rows && <li className="p-3 text-[13px] text-[#5B6B80]">Loading…</li>}
          {rows && rows.length === 0 && <li className="p-3 text-[13px] text-[#5B6B80]">No {status === "all" ? "" : status} chats.</li>}
          {(rows ?? []).map((r) => (
            <li key={r.id} className="border-t border-[#EEF1F7] first:border-t-0">
              <button type="button" onClick={() => void openChat(r.id)} className={`grid w-full gap-0.5 px-3 py-2.5 text-left text-[13px] ${chat?.id === r.id ? "bg-[#EFF6FF]" : "hover:bg-[#F8FAFC]"}`}>
                <span className={r.unread ? "font-bold" : "font-semibold"}>{r.name}{r.unread ? " ●" : ""}</span>
                <span className="truncate text-[#475569]">{r.last?.body ?? ""}</span>
                <span className="text-[11.5px] text-[#5B6B80]">{when(r.lastMessageAt)}{r.status === "closed" ? " · closed" : ""}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="flex min-h-[320px] flex-col rounded-xl border border-[#E3E8EF]">
          {!chat ? <p className="m-auto p-4 text-[13px] text-[#5B6B80]">Pick a chat to read and reply.</p> : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF1F7] px-3 py-2 text-[13px]">
                <span><strong>{chat.name}</strong>{chat.email ? ` · ${chat.email}` : ""}{chat.phone ? ` · ${chat.phone}` : ""}{chat.pageUrl ? <span className="text-[#5B6B80]"> · from {chat.pageUrl}</span> : null}</span>
                <span className="flex gap-2">
                  {chat.leadId && <Link href={`/master/customers/${encodeURIComponent(chat.leadId)}`} className={btn}>Open lead</Link>}
                  {chat.status === "open" && <button type="button" className={btn} disabled={busy} onClick={close}>Close chat</button>}
                </span>
              </div>
              <div className="flex max-h-[340px] flex-1 flex-col gap-2 overflow-y-auto p-3">
                {chat.messages.map((m) => (
                  <div key={m.id} className={`max-w-[85%] rounded-xl px-3 py-2 text-[13px] ${m.author === "visitor" ? "mr-auto border border-[#E3E8EF] bg-white" : m.author === "system" ? "mx-auto bg-[#F1F5F9] text-[12px] text-[#475569]" : "ml-auto bg-[#1E3A8A] text-white"}`}>
                    <div className="mb-0.5 text-[11px] opacity-80">{m.author === "visitor" ? chat.name : m.name ?? "EasyLink"} · {when(m.at)}</div>
                    <p className="m-0 whitespace-pre-wrap break-words">{m.body}</p>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 border-t border-[#EEF1F7] p-2">
                <label className="sr-only" htmlFor="wc-reply">Reply</label>
                <textarea id="wc-reply" rows={2} maxLength={1500} value={reply} onChange={(e) => setReply(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} placeholder={`Reply to ${chat.name}`} className="flex-1 rounded-[8px] border border-[#CBD5E1] px-3 py-2 text-[13px]" />
                <button type="button" className="rounded-[8px] bg-[#1E3A8A] px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-50" disabled={busy || !reply.trim()} onClick={() => void send()}>Send</button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
