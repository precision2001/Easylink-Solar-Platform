"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ai, AiNotConnectedError, AiOwnerOnlyError, AiSignedOutError, timeAgo, type AiSpendSummary } from "@/lib/ai-platform/client";

/**
 * AI spend: what EasyLink AI has cost today, this month and this year (Sydney
 * time), by agent, with the limits that stop it. Refreshes itself every 30
 * seconds while the tab is open.
 */
const REFRESH_MS = 30_000;
const BAR = "#1D6FD8";
const BAR_TODAY = "#0B2545";

const money = (n: number) => new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", minimumFractionDigits: 2 }).format(n);
const shortDay = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "UTC" });
const monthName = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString("en-AU", { month: "long", year: "numeric", timeZone: "UTC" });

type LimitKey = "dailyBudgetAud" | "monthlyBudgetAud" | "yearlyBudgetAud";
const LIMITS: { key: LimitKey; label: string; resets: string }[] = [
  { key: "dailyBudgetAud", label: "Daily limit", resets: "Resets at midnight, Sydney time" },
  { key: "monthlyBudgetAud", label: "Monthly limit", resets: "Resets on the 1st of the month" },
  { key: "yearlyBudgetAud", label: "Yearly limit", resets: "Resets on 1 January" },
];
const STOP_TEXT = {
  day: "today's limit has been reached. Work starts again at midnight, Sydney time, or when you raise the daily limit.",
  month: "this month's limit has been reached. Work starts again on the 1st, or when you raise the monthly limit.",
  year: "this year's limit has been reached. Work starts again on 1 January, or when you raise the yearly limit.",
} as const;

function Tile({ title, sub, p }: { title: string; sub: string; p: AiSpendSummary["today"] | AiSpendSummary["month"] | AiSpendSummary["year"] }) {
  const pct = p.limitAud && p.limitAud > 0 ? Math.min(100, (p.spentAud / p.limitAud) * 100) : p.limitAud === 0 ? 100 : null;
  const near = pct != null && pct >= 80 && !p.over;
  const tone = p.over ? ["#991B1B", "#FEE2E2", "Limit reached"] : near ? ["#92400E", "#FFFBEB", "Close to the limit"] : null;
  return (
    <section className="flex min-w-[240px] flex-1 flex-col gap-2 rounded-[14px] border border-[#E3E8EF] bg-white p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="m-0 text-[14px] font-semibold text-[#475569]">{title}</h2>
        <span className="text-[12px] text-[#64748B]">{sub}</span>
      </div>
      <div className="font-source-sans text-[34px] font-bold leading-none tabular-nums text-[#0F172A]">{money(p.spentAud)}</div>
      <div className="text-[13px] text-[#475569]">
        {p.limitAud == null ? "No limit set" : `of ${money(p.limitAud)} · ${money(p.leftAud ?? 0)} left`} · {p.runs.toLocaleString("en-AU")} {p.runs === 1 ? "run" : "runs"}
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-[#EEF2F6]"
        role={pct == null ? undefined : "progressbar"}
        aria-valuemin={pct == null ? undefined : 0}
        aria-valuemax={pct == null ? undefined : 100}
        aria-valuenow={pct == null ? undefined : Math.round(pct)}
        aria-label={pct == null ? undefined : `${title}: ${Math.round(pct)}% of the limit used`}
      >
        {pct != null && <div className="h-full rounded-full" style={{ width: `${pct}%`, background: p.over ? "#B91C1C" : near ? "#B45309" : BAR }} />}
      </div>
      {tone && (
        <span className="self-start rounded-full px-2 py-0.5 text-[12px] font-semibold" style={{ color: tone[0], background: tone[1] }}>
          {p.over ? "● " : "▲ "}
          {tone[2]}
        </span>
      )}
    </section>
  );
}

function DayChart({ days, dailyLimit }: { days: AiSpendSummary["days"]; dailyLimit: number | null }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const peak = Math.max(...days.map((d) => d.aud), dailyLimit ?? 0, 0.01);
  const top = peak * 1.1;
  const H = 150;
  const today = days.length - 1;
  const shown = hover ?? today;
  const limitY = dailyLimit != null && dailyLimit > 0 ? H - (dailyLimit / top) * H : null;
  return (
    <section className="rounded-[14px] border border-[#E3E8EF] bg-white p-5">
      <div className="flex flex-wrap items-baseline gap-3">
        <h2 className="m-0 flex-grow font-source-sans text-[18px] font-bold text-[#0F172A]">Spend per day, last 30 days</h2>
        <span className="text-[13px] tabular-nums text-[#334155]" aria-live="polite">
          <strong className="text-[#0F172A]">{shortDay(days[shown]!.day)}</strong>
          {shown === today ? " (today)" : ""}: {money(days[shown]!.aud)} · {days[shown]!.runs} runs
        </span>
        <button type="button" onClick={() => setTable((t) => !t)} className="rounded-[8px] border border-[#CBD5E1] bg-white px-2.5 py-1 text-[12px] font-semibold text-[#0B4A7A]">
          {table ? "Show chart" : "Show as table"}
        </button>
      </div>
      {table ? (
        <div className="mt-3 max-h-[260px] overflow-y-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="text-[#475569]">
                <th className="border-b border-[#E3E8EF] p-2 font-semibold">Day</th>
                <th className="border-b border-[#E3E8EF] p-2 text-right font-semibold">Spend</th>
                <th className="border-b border-[#E3E8EF] p-2 text-right font-semibold">Runs</th>
              </tr>
            </thead>
            <tbody>
              {[...days].reverse().map((d) => (
                <tr key={d.day}>
                  <td className="border-b border-[#EEF2F6] px-2 py-1.5 text-[#0F172A]">{shortDay(d.day)}</td>
                  <td className="border-b border-[#EEF2F6] px-2 py-1.5 text-right tabular-nums text-[#0F172A]">{money(d.aud)}</td>
                  <td className="border-b border-[#EEF2F6] px-2 py-1.5 text-right tabular-nums text-[#475569]">{d.runs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-3 flex gap-2">
          <div className="flex flex-col justify-between text-right text-[11px] tabular-nums text-[#64748B]" style={{ height: H }}>
            <span>{money(top)}</span>
            <span>{money(top / 2)}</span>
            <span>$0</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="relative border-b border-[#CBD5E1]" style={{ height: H }} onMouseLeave={() => setHover(null)}>
              <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-[#EEF2F6]" />
              {limitY != null && (
                <div className="absolute inset-x-0 border-t-2 border-dashed border-[#B91C1C]" style={{ top: limitY }}>
                  <span className="absolute left-1 -top-[18px] rounded-[4px] bg-white px-1 text-[11px] font-semibold text-[#334155]">Daily limit {money(dailyLimit!)}</span>
                </div>
              )}
              <div className="absolute inset-0 flex items-end gap-[2px]">
                {days.map((d, i) => (
                  <button
                    key={d.day}
                    type="button"
                    onMouseEnter={() => setHover(i)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                    aria-label={`${shortDay(d.day)}: ${money(d.aud)}, ${d.runs} runs`}
                    className="flex h-full min-w-0 flex-1 cursor-default items-end border-0 bg-transparent p-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1D6FD8]"
                    style={{ background: hover === i ? "#F1F5F9" : "transparent" }}
                  >
                    <span
                      className="block w-full rounded-t-[4px]"
                      style={{ height: d.aud > 0 ? Math.max(2, (d.aud / top) * H) : 0, background: i === today ? BAR_TODAY : BAR, opacity: hover == null || hover === i ? 1 : 0.55 }}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-1 flex justify-between text-[11px] text-[#64748B]">
              <span>{shortDay(days[0]!.day)}</span>
              <span>{shortDay(days[Math.floor(days.length / 2)]!.day)}</span>
              <span>Today</span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function MasterAiSpend() {
  const [data, setData] = useState<AiSpendSummary | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "offline" | "signedout" | "owneronly" | "error">("loading");
  const [draft, setDraft] = useState<Record<LimitKey, string>>({ dailyBudgetAud: "", monthlyBudgetAud: "", yearlyBudgetAud: "" });
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [, tick] = useState(0);
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;
  const blockedRef = useRef(false);
  blockedRef.current = state === "owneronly";

  const fill = useCallback((s: AiSpendSummary) => {
    const str = (n: number | null) => (n == null ? "" : String(n));
    setDraft({ dailyBudgetAud: str(s.today.limitAud), monthlyBudgetAud: str(s.month.limitAud), yearlyBudgetAud: str(s.year.limitAud) });
  }, []);

  const load = useCallback(
    async (fresh = false) => {
      try {
        const s = await ai.spend(fresh);
        setData(s);
        setState("ready");
        if (!dirtyRef.current) fill(s);
      } catch (e) {
        if (e instanceof AiNotConnectedError) setState("offline");
        else if (e instanceof AiSignedOutError) setState("signedout");
        else if (e instanceof AiOwnerOnlyError) {
          setData(null);
          setState("owneronly");
        }
        else setState((cur) => (cur === "ready" ? "ready" : "error"));
      }
    },
    [fill],
  );

  useEffect(() => {
    void load(true);
    const t = setInterval(() => {
      if (document.visibilityState === "visible" && !blockedRef.current) void load();
    }, REFRESH_MS);
    const clock = setInterval(() => tick((n) => n + 1), 10_000);
    return () => {
      clearInterval(t);
      clearInterval(clock);
    };
  }, [load]);

  const parsed = useMemo(() => {
    const out: Partial<Record<LimitKey, number | null>> = {};
    const errors: Partial<Record<LimitKey, string>> = {};
    for (const { key } of LIMITS) {
      const v = draft[key].trim().replace(/[$,\s]/g, "");
      if (v === "") out[key] = null;
      else if (!/^\d+(\.\d{1,2})?$/.test(v)) errors[key] = "Enter dollars, such as 25 or 25.50";
      else out[key] = Number(v);
    }
    return { out, errors };
  }, [draft]);
  const hasErrors = Object.keys(parsed.errors).length > 0;
  const d = parsed.out.dailyBudgetAud;
  const m = parsed.out.monthlyBudgetAud;
  const y = parsed.out.yearlyBudgetAud;
  const warning =
    d != null && m != null && d > m
      ? "The daily limit is higher than the monthly limit, so the monthly limit will stop work first."
      : m != null && y != null && m > y
        ? "The monthly limit is higher than the yearly limit, so the yearly limit will stop work first."
        : null;

  async function save() {
    if (hasErrors) return;
    setSaving(true);
    setNote(null);
    try {
      await ai.setLimits(parsed.out as Record<LimitKey, number | null>);
      setDirty(false);
      dirtyRef.current = false;
      await load(true);
      setNote({ ok: true, text: "Limits saved" });
    } catch (e) {
      if (e instanceof AiOwnerOnlyError) return setNote({ ok: false, text: "Only the owner can change the limits." });
      setNote({ ok: false, text: e instanceof Error && e.message ? `Couldn't save the limits: ${e.message}` : "Couldn't save the limits. Try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-full flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-[#E3E8EF] bg-white px-8 py-3.5">
        <nav aria-label="Breadcrumb" className="flex-grow text-[13px] text-[#5B6B80]">
          AI operations <span aria-hidden="true">/</span> <span className="font-semibold text-[#0F172A]">AI spend</span>
        </nav>
        <Link href="/master/ai-control" className="text-[13px] font-semibold text-[#0B4A7A] hover:underline">
          AI control centre
        </Link>
        <Link href="/master/ai-decisions" className="text-[13px] font-semibold text-[#0B4A7A] hover:underline">
          Decision records
        </Link>
      </header>
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 px-8 py-6 pb-14">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-grow flex-col gap-1">
            <h1 className="m-0 font-source-sans text-[28px] font-bold text-[#0F172A]">AI spend</h1>
            <span className="text-[14px] text-[#475569]">
              {data ? (
                <>
                  <span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#16A34A] align-middle" aria-hidden="true" /> Live · updated {timeAgo(data.asOf)} · Sydney time
                </>
              ) : (
                "What EasyLink AI costs, and the limits that stop it."
              )}
            </span>
          </div>
          <button type="button" onClick={() => void load(true)} className="h-9 rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-[13px] font-semibold text-[#0F172A] hover:border-[#94A3B8]">
            Refresh
          </button>
        </div>

        {state === "loading" && <p className="text-[14px] text-[#475569]">Loading spend…</p>}
        {state === "offline" && <p className="rounded-[12px] border border-[#E3E8EF] bg-white p-5 text-[14px] text-[#334155]">The AI platform isn&apos;t connected to this site, so there is no spend to show.</p>}
        {state === "owneronly" && (
          <p className="rounded-[12px] border border-[#E3E8EF] bg-white p-5 text-[14px] text-[#334155]">
            <strong className="text-[#0F172A]">AI spend is for the owner only.</strong> Sign in with the owner account to see spend and change the limits.
          </p>
        )}
        {state === "signedout" && <p className="rounded-[12px] border border-[#E3E8EF] bg-white p-5 text-[14px] text-[#334155]">Your sign-in has expired. Sign in again to see AI spend.</p>}
        {state === "error" && (
          <p className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] p-5 text-[14px] text-[#991B1B]">
            Couldn&apos;t load AI spend.{" "}
            <button type="button" onClick={() => void load(true)} className="font-semibold underline">
              Try again
            </button>
          </p>
        )}

        {data && state === "ready" && (
          <>
            {data.stoppedBy && (
              <div role="alert" className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-5 py-3.5 text-[14px] text-[#7F1D1D]">
                <strong>EasyLink AI has stopped:</strong> {STOP_TEXT[data.stoppedBy]}
              </div>
            )}

            <div className="flex flex-wrap gap-4">
              <Tile title="Today" sub={shortDay(data.today.day)} p={data.today} />
              <Tile title="This month" sub={monthName(data.month.month)} p={data.month} />
              <Tile title="This year" sub={data.year.year} p={data.year} />
            </div>

            <section className="rounded-[14px] border border-[#E3E8EF] bg-white p-5">
              <h2 className="m-0 font-source-sans text-[18px] font-bold text-[#0F172A]">Spend limits</h2>
              <p className="mb-3 mt-1 max-w-[80ch] text-[13px] text-[#475569]">
                When a limit is reached, the agents stop and roof reading pauses until the limit resets or you raise it. Leave a box empty for no limit.
              </p>
              <form
                className="flex flex-wrap items-start gap-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void save();
                }}
              >
                {LIMITS.map(({ key, label, resets }) => (
                  <label key={key} htmlFor={`limit-${key}`} className="flex min-w-[200px] flex-1 flex-col gap-1 text-[13px] font-semibold text-[#0F172A]">
                    {label}
                    <span className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] font-normal text-[#64748B]">A$</span>
                      <input
                        id={`limit-${key}`}
                        inputMode="decimal"
                        placeholder="No limit"
                        value={draft[key]}
                        aria-invalid={!!parsed.errors[key]}
                        aria-describedby={`limit-${key}-help`}
                        onChange={(e) => {
                          setDraft((cur) => ({ ...cur, [key]: e.target.value }));
                          setDirty(true);
                          setNote(null);
                        }}
                        className="h-10 w-full rounded-[10px] border border-[#CBD5E1] bg-white pl-10 pr-3 text-[14px] font-normal tabular-nums text-[#0F172A] aria-[invalid=true]:border-[#B91C1C]"
                      />
                    </span>
                    <span id={`limit-${key}-help`} className={`text-[12px] font-normal ${parsed.errors[key] ? "text-[#B91C1C]" : "text-[#64748B]"}`}>
                      {parsed.errors[key] ?? resets}
                    </span>
                  </label>
                ))}
                <div className="flex flex-col gap-1 pt-[21px]">
                  <button type="submit" disabled={saving || hasErrors || !dirty} className="h-10 rounded-[10px] bg-[#0B2545] px-5 text-[14px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
                    {saving ? "Saving…" : "Save limits"}
                  </button>
                </div>
              </form>
              {warning && <p className="mb-0 mt-3 text-[13px] text-[#92400E]">▲ {warning}</p>}
              <p className="mb-0 mt-3 min-h-[18px] text-[13px]" aria-live="polite" style={{ color: note ? (note.ok ? "#166534" : "#B91C1C") : "#64748B" }}>
                {note ? note.text : data.limitsUpdatedAt ? `Limits last changed ${timeAgo(data.limitsUpdatedAt)}.` : "No limits have been set yet."}
              </p>
            </section>

            <DayChart days={data.days} dailyLimit={data.today.limitAud} />

            <section className="rounded-[14px] border border-[#E3E8EF] bg-white p-5">
              <h2 className="m-0 font-source-sans text-[18px] font-bold text-[#0F172A]">Spend by agent</h2>
              {data.agents.length === 0 ? (
                <p className="mb-0 mt-2 text-[14px] text-[#475569]">No agent has run this year.</p>
              ) : (
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[560px] border-collapse text-left text-[13px]">
                    <thead>
                      <tr className="text-[#475569]">
                        <th className="border-b border-[#E3E8EF] p-2 font-semibold">Agent</th>
                        <th className="border-b border-[#E3E8EF] p-2 text-right font-semibold">Today</th>
                        <th className="border-b border-[#E3E8EF] p-2 text-right font-semibold">Runs today</th>
                        <th className="border-b border-[#E3E8EF] p-2 text-right font-semibold">This month</th>
                        <th className="border-b border-[#E3E8EF] p-2 text-right font-semibold">This year</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.agents.map((a) => (
                        <tr key={a.agentId}>
                          <td className="border-b border-[#EEF2F6] px-2 py-2 font-semibold text-[#0F172A]">{a.name}</td>
                          <td className="border-b border-[#EEF2F6] px-2 py-2 text-right tabular-nums text-[#0F172A]">{money(a.todayAud)}</td>
                          <td className="border-b border-[#EEF2F6] px-2 py-2 text-right tabular-nums text-[#475569]">{a.runsToday}</td>
                          <td className="border-b border-[#EEF2F6] px-2 py-2 text-right tabular-nums text-[#0F172A]">{money(a.monthAud)}</td>
                          <td className="border-b border-[#EEF2F6] px-2 py-2 text-right tabular-nums text-[#0F172A]">{money(a.yearAud)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <p className="m-0 max-w-[95ch] text-[13px] text-[#64748B]">
              <strong className="text-[#475569]">What is counted:</strong> EasyLink AI agents and roof reading on the AI platform, costed from the work each run did. Phone calls handled by Jay, call reviews, call summaries and business research are billed
              separately by AWS and are not in these figures or limits. Amounts are estimates in Australian dollars; your AWS bill is the final figure.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
