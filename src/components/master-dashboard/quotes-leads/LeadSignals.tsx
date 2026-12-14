"use client";

import { useEffect, useState } from "react";
import { fetchLeadSignals, intentLabel, markLeadSignalsSeen, type LeadSignal, type LeadSignals, type SignalSummary } from "@/lib/admin/leads-pipeline";
import { SignalMasterPanel } from "@/components/master-dashboard/quotes-leads/SignalMasterPanel";

/**
 * Signals on a lead card (owner's design, 15 Nov 2026).
 *
 * The chip shows the lead's Intent and how many signals are new to the person
 * looking; it glows until they open it. Opening shows, inside the same card,
 * what has happened (newest first) and the next best step. Everything shown
 * comes from the lead's real records: the server reads them, nothing is
 * made up here. The next step is chosen by plain rules, so it is not labelled
 * as EasyLink AI.
 */

const TZ = "Australia/Sydney";

const SIGNAL_GROUPS: { label: string; kinds: LeadSignal["kind"][] }[] = [
  { label: "Quotes", kinds: ["quote"] },
  { label: "Design", kinds: ["design"] },
  { label: "Contact", kinds: ["call", "email", "sms", "message"] },
  { label: "Tasks", kinds: ["task", "note", "visit"] },
  { label: "Lead", kinds: ["lead", "stage"] },
];

/** Puts a timeline into Quotes, Design, Contact, Tasks and Lead, dropping empty groups. */
export function groupSignals<T extends { kind: LeadSignal["kind"] }>(signals: T[]) {
  return SIGNAL_GROUPS.map((g) => ({ label: g.label, items: signals.filter((s) => g.kinds.includes(s.kind)) })).filter((g) => g.items.length > 0);
}

/** Points for a sparkline, left to right. */
export function sparklinePoints(scores: number[], width = 120, height = 28) {
  if (scores.length < 2) return "";
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  return scores
    .map((s, i) => {
      const x = (i / (scores.length - 1)) * width;
      const y = height - 2 - ((s - min) / (max - min || 1)) * (height - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

/**
 * "Today 9:12 am", "Yesterday", "3 days ago", "12 Oct".
 *
 * Today and Yesterday follow the Sydney calendar. After that, the number of
 * days is elapsed time, rounded, the same way the "Sent N days ago" chip and
 * the overdue chip count. A calendar count is one day higher when the event
 * was late in the evening and it is now early morning, so every row on that
 * day used to say "7 days ago" while the rest of the card said 6.
 */
export function signalWhen(iso: string, now = new Date()) {
  const at = new Date(iso);
  const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });
  const calendar = Math.round((new Date(day(now)).getTime() - new Date(day(at)).getTime()) / 86_400_000);
  if (calendar <= 0) return `Today ${at.toLocaleTimeString("en-AU", { timeZone: TZ, hour: "numeric", minute: "2-digit" })}`;
  if (calendar === 1) return "Yesterday";
  if (calendar < 14) {
    const elapsed = Math.round((now.getTime() - at.getTime()) / 86_400_000);
    const n = Math.min(13, Math.max(2, elapsed));
    return `${n} days ago`;
  }
  return at.toLocaleDateString("en-AU", { timeZone: TZ, day: "numeric", month: "short", ...(calendar > 300 ? { year: "numeric" } : {}) });
}

export function SignalsChip({
  customerName,
  signals,
  open,
  onToggle,
}: {
  customerName: string;
  signals: SignalSummary;
  open: boolean;
  onToggle: () => void;
}) {
  const warm = signals.trend === "cooling";
  const fresh = signals.newCount > 0;
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={`Signals for ${customerName}: ${intentLabel(signals)}${fresh ? `, ${signals.newCount} new` : ""}`}
      onClick={onToggle}
      className={`mt-auto flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-full border px-3.5 text-[14px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
        warm ? "border-[#B45309] bg-[#FFF7ED] text-[#7A3E00] hover:bg-[#FFEDD5]" : "border-[#1976D2] bg-[#EFF6FF] text-[#0D47A1] hover:bg-[#DBEAFE]"
      } ${fresh ? (warm ? "lead-signal-glow-warm" : "lead-signal-glow") : ""}`}
    >
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${warm ? "bg-[#B45309]" : "bg-[#1976D2]"}`} />
      <span className="truncate">
        Signals · {intentLabel(signals)}
        {fresh ? ` · ${signals.newCount} new` : ""}
      </span>
    </button>
  );
}

export function SignalsPanel({ leadId, onSeen }: { leadId: string; onSeen: () => void }) {
  const [data, setData] = useState<LeadSignals | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [showWhy, setShowWhy] = useState(false);
  const [history, setHistory] = useState<number[]>([]);

  useEffect(() => {
    let live = true;
    fetch(`/api/admin/leads/${encodeURIComponent(leadId)}/intent`, { cache: "no-store" })
      .then((r) => r.json())
      .then((body: { data?: { score: number }[] }) => {
        if (live && Array.isArray(body?.data)) setHistory(body.data.map((d) => d.score));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [leadId]);

  useEffect(() => {
    let live = true;
    fetchLeadSignals(leadId)
      .then((d) => {
        if (!live) return;
        setData(d);
        // Opening is what clears "new": tell the server, then the card.
        markLeadSignalsSeen(leadId)
          .then(() => live && onSeen())
          .catch(() => {});
      })
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : "Could not load this lead's signals."));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per opened lead
  }, [leadId]);

  if (error) {
    return (
      <p role="alert" className="m-0 rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[14.5px] text-[#991B1B]">
        {error}
      </p>
    );
  }
  if (!data) return <p className="m-0 px-1 text-[14.5px] text-[#475569]">Loading signals…</p>;

  const shown = showAll ? data.signals : data.signals.slice(0, 8);
  const groups = groupSignals(shown);
  const line = sparklinePoints(history);
  return (
    <div className="grid gap-x-7 gap-y-4 border-t border-[#E7E3DB] pt-4 @min-[900px]:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <section aria-label="Latest signals" className="flex min-w-0 flex-col gap-2">
        <h3 className="m-0 text-[15px] font-bold text-[#0D47A1]">Latest signals</h3>
        {groups.length ? (
          <div className="flex flex-col gap-3">
            {groups.map((g) => (
              <div key={g.label}>
                <h4 className="m-0 text-[12px] font-bold uppercase tracking-[0.04em] text-[#64748B]">{g.label}</h4>
                <ol className="m-0 mt-1 flex list-none flex-col gap-1.5 p-0">
                  {g.items.map((s) => (
                    <li key={s.id} className="flex items-baseline gap-2.5">
                      <span className="w-[112px] shrink-0 text-[14px] font-semibold text-[#1E293B]">{signalWhen(s.at)}</span>
                      <span className="min-w-0 text-[15.5px] text-[#0F172A] [overflow-wrap:anywhere]">
                        {s.text}
                        {s.isNew ? <span className="ml-2 rounded-full bg-[#DBEAFE] px-1.5 py-[1px] text-[11.5px] font-bold text-[#0D47A1]">New</span> : null}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        ) : (
          <p className="m-0 text-[14.5px] text-[#475569]">Nothing recorded on this lead yet.</p>
        )}
        {data.signals.length > 5 ? (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="w-fit rounded-[8px] px-1 py-1.5 text-[14px] font-semibold text-[#1976D2] hover:underline focus-visible:outline-2 focus-visible:outline-[#2563EB]"
          >
            {showAll ? "Show fewer" : `Show all ${data.signals.length}${data.total > data.signals.length ? ` of ${data.total}` : ""}`}
          </button>
        ) : null}
      </section>

      <section aria-label="Next best step" className="flex min-w-0 flex-col gap-2">
        <h3 className="m-0 text-[15px] font-bold text-[#0D47A1]">Next best step</h3>
        <SignalMasterPanel leadId={leadId} portal="admin" />
        {line ? (
          <svg width="120" height="28" viewBox="0 0 120 28" role="img" aria-label={`Intent over ${history.length} days`}>
            <polyline fill="none" stroke="#1976D2" strokeWidth="2" points={line} />
          </svg>
        ) : null}
        {data.nextStep ? (
          <>
            <div className="font-source-sans text-[20px] font-bold leading-tight text-[#0F172A]">{data.nextStep.title}</div>
            <div className="text-[15px] text-[#1E293B]">{data.nextStep.why}</div>
          </>
        ) : (
          <div className="text-[15px] text-[#475569]">Nothing to suggest for this lead.</div>
        )}
        <button
          type="button"
          aria-expanded={showWhy}
          onClick={() => setShowWhy((v) => !v)}
          className="w-fit rounded-[8px] px-1 py-1.5 text-[14px] font-semibold text-[#1976D2] hover:underline focus-visible:outline-2 focus-visible:outline-[#2563EB]"
        >
          {showWhy ? "Hide" : "Why"} Intent is {data.intent.score}
        </button>
        {showWhy ? (
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {data.intent.reasons.map((r) => (
              <li key={r.text} className="flex items-baseline justify-between gap-3 text-[14.5px] text-[#1E293B]">
                <span>{r.text}</span>
                <span className="shrink-0 font-semibold tabular-nums">{r.points > 0 ? `+${r.points}` : r.points}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}
