"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { QuoteStatusChip } from "@/components/quotes/QuoteParts";
import { effectiveStatus, listStaffQuotes, quoteNumberLabel, type Quote } from "@/lib/quotes";

/** A lead's open quotes, as the leads list gets them: how many, and the lowest total. */
export type OpenQuotes = { count: number; fromCents: number | null };
/** Every quote made for the lead, whatever its status. */
export type AllQuotes = { total: number; acceptedCents: number | null };

const aud = (cents: number) => `$${Math.round(cents / 100).toLocaleString("en-AU")}`;
const OPEN = new Set(["DRAFT", "SENT", "VIEWED"]);

/** The chip's words: "3 options · from $24,900", or one quote's total; with none open, what is left. */
export function quoteChipLabel(q: OpenQuotes | null | undefined, all?: AllQuotes | null): string {
  if (q && q.count > 0) {
    const from = q.fromCents != null ? aud(q.fromCents) : null;
    if (q.count > 1) return `${q.count} options${from ? ` · from ${from}` : ""}`;
    return from ? `Quote · ${from}` : "1 quote";
  }
  if (all?.acceptedCents != null) return `Accepted · ${aud(all.acceptedCents)}`;
  const n = all?.total ?? 0;
  return `${n} ${n === 1 ? "quote" : "quotes"} · none open`;
}

/** Open options first (smallest battery first, lettered A, B, C); then accepted; then everything else, newest first. */
export function groupLeadQuotes(list: Quote[], now = new Date()) {
  const open: Quote[] = [];
  const accepted: Quote[] = [];
  const earlier: Quote[] = [];
  for (const q of list) {
    const s = effectiveStatus(q, now);
    if (OPEN.has(s)) open.push(q);
    else if (s === "ACCEPTED") accepted.push(q);
    else earlier.push(q);
  }
  open.sort((a, b) => (a.batteryKwh ?? 0) - (b.batteryKwh ?? 0) || a.version - b.version);
  const newest = (a: Quote, b: Quote) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "") || b.version - a.version;
  accepted.sort(newest);
  earlier.sort(newest);
  return { open, accepted, earlier };
}

function optionName(q: Quote) {
  return q.batteryKwh && q.batteryKwh > 0 ? `${+q.batteryKwh.toFixed(1)} kWh battery` : "Solar only";
}

/**
 * The Quotes row on a lead card: every quote made for the customer. The open
 * ones (one per battery option) lead, then the accepted one, then earlier
 * versions and closed quotes. Each opens in the quotes drawer; drafts can be
 * sent from here.
 */
export function QuoteOptionsChip({
  leadId,
  customerName,
  open: openQuotes,
  all,
  asRow,
  onOpenQuote,
  onNewQuote,
}: {
  leadId: string;
  customerName: string;
  open: OpenQuotes | null | undefined;
  all?: AllQuotes | null;
  /** A full-width row button (lead card) instead of the small chip. */
  asRow?: boolean;
  /** Opens one quote in the quotes drawer, or all of them with null. */
  onOpenQuote?: (quoteId: string | null) => void;
  onNewQuote?: () => void;
}) {
  const [shown, setShown] = useState(false);
  const [items, setItems] = useState<Quote[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!shown) return;
    const off = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setShown(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setShown(false);
    document.addEventListener("mousedown", off);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", off);
      document.removeEventListener("keydown", esc);
    };
  }, [shown]);

  async function load() {
    try {
      setItems(await listStaffQuotes("admin", { leadId }));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load quotes.");
      setItems([]);
    }
  }

  async function send(q: Quote) {
    setBusy(q.id);
    try {
      const res = await fetch(`/api/admin/quotes/${encodeURIComponent(q.id)}/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: "email" }),
      });
      const json = (await res.json().catch(() => null)) as { message?: string } | null;
      if (!res.ok) throw new Error(json?.message ?? "Couldn't send the quote.");
      toast.success(`${quoteNumberLabel(q.number)} sent to ${customerName}.`);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't send the quote.");
    } finally {
      setBusy(null);
    }
  }

  function openOne(id: string | null) {
    setShown(false);
    onOpenQuote?.(id);
  }

  const openCount = openQuotes?.count ?? 0;
  const anyQuotes = openCount > 0 || (all?.total ?? 0) > 0;
  const groups = items ? groupLeadQuotes(items) : null;

  const row = (q: Quote, badge: string, dark: boolean) => (
    <li key={q.id} className="flex items-center gap-1 rounded-[8px] hover:bg-[#F8FAFC]">
      <button
        type="button"
        onClick={() => openOne(q.id)}
        disabled={!onOpenQuote}
        title={`Open ${quoteNumberLabel(q.number)}`}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-[8px] px-2 py-1.5 text-left focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#2563EB] disabled:cursor-default"
      >
        <span
          className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${dark ? "bg-[#0B2A4A] text-[#FDE047]" : "bg-[#E2E8F0] text-[#475569]"}`}
        >
          {badge}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-bold text-[#0F172A]">
            {optionName(q)} · {aud(q.totalCents)}
          </span>
          <span className="block truncate text-[11.5px] text-[#64748B]">
            {quoteNumberLabel(q.number)} · v{q.version}
            {q.systemKw ? ` · ${+q.systemKw.toFixed(2)} kW` : ""}
          </span>
        </span>
        <QuoteStatusChip quote={q} />
      </button>
      {q.status === "DRAFT" ? (
        <button
          type="button"
          disabled={busy != null}
          onClick={() => void send(q)}
          className="mr-1 shrink-0 rounded-[7px] bg-[#2563EB] px-2.5 py-1 text-[12px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
        >
          {busy === q.id ? "Sending…" : "Send"}
        </button>
      ) : null}
    </li>
  );
  const heading = (text: string) => (
    <p className="px-2 pb-1 pt-2 text-[11px] font-bold uppercase tracking-[0.6px] text-[#64748B]">{text}</p>
  );

  if (!anyQuotes) return null;
  const label = quoteChipLabel(openQuotes, all);
  return (
    <div ref={box} className={asRow ? "relative w-full" : "relative mt-1.5"}>
      <button
        type="button"
        aria-expanded={shown}
        aria-haspopup="dialog"
        title={`Every quote for ${customerName}`}
        onClick={() => {
          const next = !shown;
          setShown(next);
          if (next) void load();
        }}
        className={
          asRow
            ? "flex h-[50px] w-full items-center gap-2.5 rounded-[14px] border border-[#CBD5E1] bg-white pl-3.5 pr-3 text-left transition-colors hover:border-[#64748B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
            : "inline-flex max-w-[180px] items-center gap-1 truncate rounded-full border border-[#C7D2FE] bg-[#EEF2FF] px-2.5 py-[3px] text-[11.5px] font-bold text-[#3730A3] hover:bg-[#E0E7FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
        }
      >
        {asRow ? (
          <>
            <span aria-hidden="true" className="flex w-[22px] shrink-0 justify-center">
              <span className={`size-2.5 rounded-[3px] ${openCount > 0 || all?.acceptedCents != null ? "bg-[#4338CA]" : "bg-[#94A3B8]"}`} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="text-[11.5px] font-semibold text-[#334155]">
                Quotes{all && all.total > openCount ? ` · ${all.total} in all` : ""}
              </span>
              <span className="truncate text-[13.5px] font-bold text-[#3730A3]">{label}</span>
            </span>
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" className="shrink-0 text-[#64748B]">
              <path d="M3 5l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </>
        ) : (
          label
        )}
      </button>
      {shown ? (
        <div
          className="absolute left-0 top-full z-30 mt-1.5 flex max-h-[420px] w-[380px] max-w-[calc(100vw-32px)] flex-col rounded-[12px] border border-[#E2E8F0] bg-white p-2 shadow-xl"
          role="dialog"
          aria-label={`Quotes for ${customerName}`}
        >
          <div className="min-h-0 flex-1 overflow-y-auto">
            {error ? <p className="px-2 py-2 text-[12.5px] text-[#B91C1C]">{error}</p> : null}
            {groups == null ? (
              <p className="px-2 py-3 text-[12.5px] text-[#64748B]">Loading…</p>
            ) : !items?.length && !error ? (
              <p className="px-2 py-3 text-[12.5px] text-[#64748B]">No quotes yet.</p>
            ) : (
              <>
                {groups.open.length ? (
                  <>
                    {heading("Open options · the customer accepts one")}
                    <ul className="flex flex-col gap-0.5">{groups.open.map((q, i) => row(q, String.fromCharCode(65 + i), true))}</ul>
                  </>
                ) : null}
                {groups.accepted.length ? (
                  <>
                    {heading("Accepted")}
                    <ul className="flex flex-col gap-0.5">{groups.accepted.map((q) => row(q, "✓", true))}</ul>
                  </>
                ) : null}
                {groups.earlier.length ? (
                  <>
                    {heading("Earlier versions and closed")}
                    <ul className="flex flex-col gap-0.5">{groups.earlier.map((q) => row(q, `v${q.version}`, false))}</ul>
                  </>
                ) : null}
              </>
            )}
          </div>
          {onOpenQuote || onNewQuote ? (
            <div className="mt-1 flex gap-4 border-t border-[#EEF2F6] px-2 pb-0.5 pt-2">
              {onOpenQuote && items?.length ? (
                <button type="button" onClick={() => openOne(null)} className="text-[12.5px] font-semibold text-[#1560B8] hover:underline">
                  Open all quotes
                </button>
              ) : null}
              {onNewQuote ? (
                <button
                  type="button"
                  onClick={() => {
                    setShown(false);
                    onNewQuote();
                  }}
                  className="text-[12.5px] font-semibold text-[#1560B8] hover:underline"
                >
                  + New quote
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
