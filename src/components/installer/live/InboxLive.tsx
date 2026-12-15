"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Kpi, LiveShell, State } from "./Shell";
import { useLive } from "./useLive";

type Person = { firstName: string; lastName: string; email: string } | null;
type Conv = { id: string; customerId: string; updatedAt: string; customer: Person; lastMessage?: { body: string; createdAt: string; senderId: string } | null };
type Emails = {
  items: { id: string; fromName: string | null; fromAddress: string; subject: string; snippet: string | null; sentAt: string; isRead: boolean; direction: string; lead: { id: string; name: string } | null }[];
  counts: { unread: number; unlinked: number };
};
type Calls = { id: string; at: string; kind: "message" | "call"; title: string; detail: string | null; who: string; lead: { id: string; name: string } }[];
type Chats = { id: string; leadId: string | null; channel?: string; customer: string; lastMessageAt: string; last: { author: string; name: string | null; body: string } | null }[];
type Row = { key: string; channel: "Portal" | "Email" | "SMS" | "Call" | "Chat" | "WhatsApp"; who: string; title: string; preview: string; at: string; unread: boolean; href: string; lead: string | null };

const when = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  return d.toDateString() === today.toDateString()
    ? d.toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit", timeZone: "Australia/Sydney" })
    : d.toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "Australia/Sydney" });
};
const name = (p: Person) => (p ? `${p.firstName} ${p.lastName}`.trim() || p.email : "Customer");

/** One inbox for your customers' portal messages and your connected email. */
export function InboxLive() {
  const conv = useLive<Conv[]>("/api/installers/conversations");
  const mail = useLive<Emails>("/api/installers/email/messages?folder=inbox&take=40");
  const calls = useLive<Calls>("/api/installers/ai/my/conversations");
  const chats = useLive<Chats>("/api/installers/web-chat");
  const [channel, setChannel] = useState<"All" | "Portal" | "Email" | "SMS" | "Call" | "Chat" | "WhatsApp">("All");
  const [q, setQ] = useState("");

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (const c of conv.data ?? []) {
      out.push({
        key: `c-${c.id}`, channel: "Portal", who: name(c.customer), title: "Portal message",
        preview: c.lastMessage?.body?.slice(0, 160) ?? "No messages yet", at: c.lastMessage?.createdAt ?? c.updatedAt,
        unread: c.lastMessage?.senderId === c.customerId,
        href: "/installers/dashboard/messages", lead: null,
      });
    }
    for (const m of mail.data?.items ?? []) {
      out.push({
        key: `e-${m.id}`, channel: "Email", who: m.fromName || m.fromAddress, title: m.subject || "(no subject)",
        preview: m.snippet ?? "", at: m.sentAt, unread: !m.isRead, href: "/installers/dashboard/email", lead: m.lead?.name ?? null,
      });
    }
    for (const m of calls.data ?? []) {
      // Email already comes from the connected mailbox above; this adds SMS, calls and voicemail.
      if (m.title === "Email received") continue;
      out.push({
        key: `t-${m.id}`, channel: m.kind === "call" ? "Call" : "SMS", who: m.who, title: m.title,
        preview: m.detail ?? m.title, at: m.at, unread: false,
        href: `/installers/dashboard/customers/record/${encodeURIComponent(m.lead.id)}`, lead: m.who === m.lead.name ? null : m.lead.name,
      });
    }
    for (const c of chats.data ?? []) {
      out.push({
        key: `w-${c.id}`, channel: c.channel === "whatsapp" ? "WhatsApp" : "Chat", who: c.customer, title: c.channel === "whatsapp" ? "WhatsApp with EasyLink" : "Website chat with EasyLink",
        preview: c.last ? `${c.last.author === "visitor" ? "" : `${c.last.name ?? "EasyLink"}: `}${c.last.body}` : "", at: c.lastMessageAt, unread: false,
        href: c.leadId ? `/installers/dashboard/customers/record/${encodeURIComponent(c.leadId)}` : "/installers/dashboard/customers", lead: null,
      });
    }
    const s = q.trim().toLowerCase();
    return out
      .filter((r) => channel === "All" || r.channel === channel)
      .filter((r) => !s || `${r.who} ${r.title} ${r.preview}`.toLowerCase().includes(s))
      .sort((a, b) => b.at.localeCompare(a.at));
  }, [conv.data, mail.data, calls.data, chats.data, channel, q]);

  const emailConnected = !mail.error;
  const waiting = (conv.data ?? []).filter((c) => c.lastMessage?.senderId === c.customerId).length;

  return (
    <LiveShell eyebrow="Communication" title="Inbox" intro="Your customers' portal messages, SMS, calls, voicemail and website chats and WhatsApp messages on your jobs, and the email in your connected mailbox, newest first. Open one to reply or to see the job.">
      <div className="grid gap-3 sm:grid-cols-4">
        <Kpi k="Portal conversations" v={String(conv.data?.length ?? "—")} s={`${waiting} waiting for your reply`} tone={waiting ? "warn" : undefined} />
        <Kpi k="Unread email" v={emailConnected ? String(mail.data?.counts.unread ?? "—") : "—"} s={emailConnected ? "In your connected mailbox" : "No mailbox connected"} />
        <Kpi k="SMS and calls" v={calls.error ? "—" : String(calls.data?.length ?? "—")} s={calls.error ? "Couldn't load them just now" : "On your jobs, latest 200"} />
        <Kpi k="Email not linked to a customer" v={emailConnected ? String(mail.data?.counts.unlinked ?? "—") : "—"} s="Link them in Email" />
      </div>
      {!emailConnected && (
        <p className="m-0 rounded-xl border border-[#DCE2EE] bg-white p-3 text-[13px]">
          Connect your Outlook or Gmail mailbox in <Link href="/installers/dashboard/email">Email</Link> to see it here too.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {(["All", "Portal", "SMS", "Call", "WhatsApp", "Chat", "Email"] as const).map((c) => (
          <button key={c} type="button" aria-pressed={channel === c} onClick={() => setChannel(c)}
            className={`rounded-full px-3 py-1 text-[13px] font-semibold ${channel === c ? "bg-[#1E3A8A] text-white" : "border border-[#DCE2EE] bg-white"}`}>{c}</button>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search the inbox" className="ml-auto rounded-lg border border-[#DCE2EE] px-3 py-1.5 text-[13px]" />
      </div>
      <State error={conv.error} loading={!conv.data && !conv.error} empty={!!conv.data && rows.length === 0} emptyText="Nothing in your inbox yet." />
      {rows.length > 0 && (
        <ul className="m-0 list-none overflow-hidden rounded-2xl border border-[#DCE2EE] bg-white p-0">
          {rows.map((r) => (
            <li key={r.key} className="border-t border-[#EEF1F7] first:border-t-0">
              <Link href={r.href} className="flex gap-3 px-4 py-3 text-[13px] text-inherit no-underline hover:bg-[#F8FAFC]">
                <span className={`mt-0.5 h-fit rounded px-1.5 py-0.5 text-[11px] font-bold ${r.channel === "Email" ? "bg-[#E0E7FF] text-[#3730A3]" : r.channel === "SMS" ? "bg-[#FEF3C7] text-[#92400E]" : r.channel === "Call" ? "bg-[#FCE7F3] text-[#9D174D]" : r.channel === "WhatsApp" ? "bg-[#DCFCE7] text-[#166534]" : r.channel === "Chat" ? "bg-[#E0F2FE] text-[#075985]" : "bg-[#DCFCE7] text-[#166534]"}`}>{r.channel}</span>
                <span className="min-w-0 grow">
                  <span className={`block truncate ${r.unread ? "font-bold" : "font-semibold"}`}>{r.who}{r.lead ? <span className="font-normal text-[#5A6478]"> · {r.lead}</span> : null}</span>
                  <span className="block truncate">{r.channel === "Portal" ? "" : r.title}</span>
                  <span className="block truncate text-[#5A6478]">{r.preview}</span>
                </span>
                <span className="whitespace-nowrap text-[12px] text-[#5A6478]">{when(r.at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </LiveShell>
  );
}
