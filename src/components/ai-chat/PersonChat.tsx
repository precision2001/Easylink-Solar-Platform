"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * "Talk to a person" inside the EasyLink AI panel: a chat with the EasyLink team,
 * kept on the visitor's lead (backend web chat). The chat id and its secret token
 * stay in this browser, so the visitor can close the page and come back.
 */
type Msg = { id: string; author: "visitor" | "staff" | "system"; name: string | null; body: string; at: string };
type Saved = { chatId: string; token: string };
const KEY = "easylink-web-chat";
/** EasyLink Solar's WhatsApp Business click-to-chat link (given by Sujay, 15 Dec 2026). */
/** WhatsApp to EasyLink on 02 9163 8128; messages land in the Ops inbox. */
export const WHATSAPP_LINK = "https://wa.me/61291638128";

function load(): Saved | null {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Saved | null;
    return v?.chatId && v.token ? v : null;
  } catch {
    return null;
  }
}
function save(v: Saved | null) {
  try {
    if (v) window.localStorage.setItem(KEY, JSON.stringify(v));
    else window.localStorage.removeItem(KEY);
  } catch {
    /* private mode: the chat lasts for this visit */
  }
}

const field = "font-inter w-full rounded-lg border border-warm-border bg-white px-3 py-2 text-sm text-navy-900 outline-none focus:border-brand-blue";

export function PersonChat({ earlierQuestions }: { earlierQuestions: string[] }) {
  const [session, setSession] = useState<Saved | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [form, setForm] = useState({ name: "", email: "", phone: "", message: "" });
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const lastAt = useRef<string | null>(null);
  const sessionRef = useRef<Saved | null>(null);

  useEffect(() => {
    const s = load();
    sessionRef.current = s;
    setSession(s);
  }, []);

  const poll = useCallback(async (full = false) => {
    const s = sessionRef.current;
    if (!s) return;
    const after = !full && lastAt.current ? `?after=${encodeURIComponent(lastAt.current)}` : "";
    const r = await fetch(`/api/public/web-chat/${s.chatId}/messages${after}`, { headers: { "x-chat-token": s.token }, cache: "no-store" }).catch(() => null);
    if (!r) return;
    if (r.status === 404) { save(null); sessionRef.current = null; setSession(null); setMessages([]); return; }
    const b = (await r.json().catch(() => ({}))) as { data?: { messages: Msg[] } };
    const fresh = b.data?.messages ?? [];
    if (!fresh.length) return;
    lastAt.current = fresh[fresh.length - 1]!.at;
    setMessages((prev) => (full ? fresh : [...prev, ...fresh.filter((m) => !prev.some((p) => p.id === m.id))]));
  }, []);

  useEffect(() => {
    if (!session) return;
    void poll(true);
    const t = setInterval(() => { if (document.visibilityState === "visible") void poll(); }, 5000);
    return () => clearInterval(t);
  }, [session, poll]);

  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight }); }, [messages.length]);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const context = earlierQuestions.length ? `\n\n(Earlier, I asked the EasyLink AI: ${earlierQuestions.slice(-3).join(" / ")})` : "";
      const r = await fetch("/api/public/web-chat/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: form.name.trim(), email: form.email.trim() || null, phone: form.phone.trim() || null, message: `${form.message.trim()}${context}`.slice(0, 2000), pageUrl: window.location.pathname }),
      });
      const b = (await r.json().catch(() => ({}))) as { message?: string; data?: { chatId: string; token: string; messages: { messages: Msg[] } } };
      if (!r.ok || !b.data) throw new Error(b.message || "The chat couldn't start. Please try again.");
      const s = { chatId: b.data.chatId, token: b.data.token };
      save(s);
      sessionRef.current = s;
      const msgs = b.data.messages.messages;
      lastAt.current = msgs[msgs.length - 1]?.at ?? null;
      setMessages(msgs);
      setSession(s);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The chat couldn't start.");
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    const s = sessionRef.current;
    const text = input.trim();
    if (!s || !text || busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(`/api/public/web-chat/${s.chatId}/messages`, { method: "POST", headers: { "Content-Type": "application/json", "x-chat-token": s.token }, body: JSON.stringify({ body: text }) });
      if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { message?: string }).message || "Not sent. Try again.");
      setInput("");
      await poll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Not sent.");
    } finally {
      setBusy(false);
    }
  }

  if (!session) {
    return (
      <form onSubmit={start} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 py-3">
        <p className="font-inter m-0 text-sm text-navy-900">Leave your details and a message. Someone from the EasyLink Solar team will reply here.</p>
        <a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="font-inter flex items-center justify-center gap-2 rounded-lg bg-[#25D366] px-4 py-2 text-sm font-semibold text-[#073B1D] no-underline">
          Prefer WhatsApp? Message us on WhatsApp
        </a>
        <p className="font-inter m-0 text-center text-[11px] text-warm-gray">or chat here</p>
        <label className="font-inter text-xs text-warm-gray">Your name<input required maxLength={80} autoComplete="name" className={field} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="font-inter text-xs text-warm-gray">Email<input type="email" maxLength={200} autoComplete="email" className={field} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        <label className="font-inter text-xs text-warm-gray">Or phone<input type="tel" maxLength={30} autoComplete="tel" className={field} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
        <label className="font-inter text-xs text-warm-gray">Message<textarea required rows={3} maxLength={1500} className={field} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></label>
        <p className="font-inter m-0 text-[11px] text-warm-gray">We use your details to reply about your enquiry. See our <a href="/privacy-policy" className="underline">privacy policy</a>.</p>
        {error && <p className="font-inter m-0 text-xs text-red-800">{error}</p>}
        <button type="submit" disabled={busy || !form.name.trim() || !form.message.trim() || !(form.email.trim() || form.phone.trim())} className="font-inter rounded-lg bg-brand-blue px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
          {busy ? "Starting…" : "Start chat"}
        </button>
      </form>
    );
  }

  return (
    <>
      <div ref={listRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-3" aria-live="polite">
        {messages.map((m) => (
          <div key={m.id} className={m.author === "visitor" ? "font-inter ml-auto max-w-[90%] rounded-xl bg-brand-blue px-3 py-2 text-sm text-white" : "font-inter mr-auto max-w-[90%] rounded-xl border border-warm-border bg-white px-3 py-2 text-sm text-navy-900"}>
            {m.author !== "visitor" && <div className="mb-0.5 text-[11px] font-semibold text-warm-gray">{m.name ?? "EasyLink"}</div>}
            <p className="m-0 whitespace-pre-wrap break-words">{m.body}</p>
          </div>
        ))}
      </div>
      {error && <p className="border-t border-red-200 bg-red-50 px-3 py-2 font-inter text-xs text-red-800">{error}</p>}
      <div className="border-t border-warm-border p-3">
        <div className="flex gap-2">
          <textarea rows={2} value={input} disabled={busy} maxLength={1500} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} placeholder="Message the EasyLink team…" className="font-inter max-h-28 min-h-[44px] flex-1 resize-y rounded-lg border border-warm-border bg-white px-3 py-2 text-sm text-navy-900 outline-none placeholder:text-warm-gray focus:border-brand-blue" />
          <button type="button" disabled={busy || !input.trim()} onClick={() => void send()} className="shrink-0 self-end rounded-lg bg-brand-blue px-4 py-2 font-inter text-sm font-medium text-white disabled:opacity-50">Send</button>
        </div>
      </div>
    </>
  );
}
