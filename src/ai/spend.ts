import type { ControlState, SpendDay, Store } from "../store/types.js";
import { AGENTS } from "./agents.js";

/**
 * AI spend, in AUD, from the cost recorded on every decision (agent runs and
 * roof readings). Days, months and years are Sydney calendar time.
 *
 * Finished days are added up once and kept as one small row per day
 * (SpendDay); today is always added up live from today's decisions. So a
 * decision is never counted twice and the totals can be rebuilt at any time.
 */
const TZ = "Australia/Sydney";
const DAY_MS = 86_400_000;

const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });

/** The Sydney calendar day ("YYYY-MM-DD") an instant falls on. */
export function sydneyDay(at: Date): string {
  return dayFmt.format(at);
}

/** The instant a Sydney calendar day starts (handles daylight saving). */
export function sydneyDayStart(day: string): Date {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  // Sydney is UTC+10 or +11, so local midnight is 13:00 or 14:00 UTC the day before.
  for (const hour of [13, 14]) {
    const t = new Date(Date.UTC(y, m - 1, d - 1, hour));
    if (sydneyDay(t) === day && sydneyDay(new Date(t.getTime() - 1)) !== day) return t;
  }
  return new Date(Date.UTC(y, m - 1, d - 1, 13));
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n, 12)).toISOString().slice(0, 10);
}

const round = (n: number) => Math.round(n * 100) / 100;

export type SpendPeriod = { spentAud: number; runs: number; limitAud: number | null; leftAud: number | null; over: boolean };
export type AgentSpend = { agentId: string; name: string; todayAud: number; monthAud: number; yearAud: number; runsToday: number };
export type SpendSummary = {
  asOf: string;
  timeZone: string;
  today: SpendPeriod & { day: string };
  month: SpendPeriod & { month: string };
  year: SpendPeriod & { year: string };
  /** Which limit is stopping the agents now, if any. */
  stoppedBy: "day" | "month" | "year" | null;
  agents: AgentSpend[];
  /** The last 30 Sydney days, oldest first. */
  days: { day: string; aud: number; runs: number }[];
  limitsUpdatedBy: string | null;
  limitsUpdatedAt: string | null;
};

export function agentName(id: string): string {
  if (AGENTS[id]) return AGENTS[id]!.name;
  if (id === "roof-designer") return "Roof designer";
  return id.replace(/[-_]/g, " ").replace(/^./, (c) => c.toUpperCase());
}

function emptyDay(day: string): SpendDay {
  return { day, aud: 0, runs: 0, byAgent: {} };
}

function addTo(d: SpendDay, agentId: string, aud: number) {
  d.aud += aud;
  d.runs += 1;
  const a = (d.byAgent[agentId] ??= { aud: 0, runs: 0 });
  a.aud += aud;
  a.runs += 1;
}

/** Add up finished days that have no row yet (first use, or after a gap). */
async function rollForward(store: Store, today: string): Promise<void> {
  const yesterday = addDays(today, -1);
  const meta = await store.getSpendMeta();
  const yearStart = `${today.slice(0, 4)}-01-01`;
  const from = meta?.rolledThrough && meta.rolledThrough >= yearStart ? addDays(meta.rolledThrough, 1) : yearStart;
  if (from > yesterday) return;
  const decisions = await store.listDecisionsBetween(sydneyDayStart(from).toISOString(), sydneyDayStart(today).toISOString());
  const days = new Map<string, SpendDay>();
  for (const d of decisions) {
    const day = sydneyDay(new Date(d.createdAt));
    if (day < from || day > yesterday) continue;
    if (!days.has(day)) days.set(day, emptyDay(day));
    addTo(days.get(day)!, d.agentId, d.costAud || 0);
  }
  for (const d of days.values()) await store.putSpendDay(d);
  await store.putSpendMeta({ rolledThrough: yesterday });
}

let cache: { at: number; key: string; value: SpendSummary } | null = null;
const CACHE_MS = 15_000;

export function clearSpendCache(): void {
  cache = null;
}

export async function spendSummary(store: Store, now: Date, opts: { fresh?: boolean } = {}): Promise<SpendSummary> {
  const control = await store.getControl();
  const key = `${control.updatedAt}|${control.dailyBudgetAud}|${control.monthlyBudgetAud}|${control.yearlyBudgetAud}`;
  if (!opts.fresh && cache && cache.key === key && now.getTime() - cache.at < CACHE_MS && now.getTime() >= cache.at) return cache.value;

  const today = sydneyDay(now);
  const month = today.slice(0, 7);
  const year = today.slice(0, 4);
  await rollForward(store, today);

  const live = emptyDay(today);
  for (const d of await store.listDecisionsBetween(sydneyDayStart(today).toISOString(), new Date(now.getTime() + 1000).toISOString())) {
    addTo(live, d.agentId, d.costAud || 0);
  }
  // The 30-day chart can reach back into last year.
  const chartFrom = addDays(today, -29);
  const from = chartFrom < `${year}-01-01` ? chartFrom : `${year}-01-01`;
  const past = (await store.listSpendDays(from, addDays(today, -1))).filter((d) => d.day < today);
  const all = [...past, live];

  const agents = new Map<string, AgentSpend>();
  const agent = (id: string) => {
    if (!agents.has(id)) agents.set(id, { agentId: id, name: agentName(id), todayAud: 0, monthAud: 0, yearAud: 0, runsToday: 0 });
    return agents.get(id)!;
  };
  let monthAud = 0;
  let monthRuns = 0;
  let yearAud = 0;
  let yearRuns = 0;
  for (const d of all) {
    const inYear = d.day.startsWith(year);
    const inMonth = d.day.startsWith(month);
    if (inYear) {
      yearAud += d.aud;
      yearRuns += d.runs;
    }
    if (inMonth) {
      monthAud += d.aud;
      monthRuns += d.runs;
    }
    for (const [id, a] of Object.entries(d.byAgent)) {
      const row = agent(id);
      if (inYear) row.yearAud += a.aud;
      if (inMonth) row.monthAud += a.aud;
      if (d.day === today) {
        row.todayAud += a.aud;
        row.runsToday += a.runs;
      }
    }
  }

  const period = (spent: number, runs: number, limit: number | null | undefined): SpendPeriod => {
    const l = limit ?? null;
    return { spentAud: round(spent), runs, limitAud: l, leftAud: l == null ? null : round(Math.max(0, l - spent)), over: l != null && spent >= l };
  };
  const t = period(live.aud, live.runs, control.dailyBudgetAud);
  const m = period(monthAud, monthRuns, control.monthlyBudgetAud);
  const y = period(yearAud, yearRuns, control.yearlyBudgetAud);

  const byDay = new Map(all.map((d) => [d.day, d]));
  const days = Array.from({ length: 30 }, (_, i) => {
    const day = addDays(today, i - 29);
    const d = byDay.get(day);
    return { day, aud: round(d?.aud ?? 0), runs: d?.runs ?? 0 };
  });

  const value: SpendSummary = {
    asOf: now.toISOString(),
    timeZone: TZ,
    today: { ...t, day: today },
    month: { ...m, month },
    year: { ...y, year },
    stoppedBy: t.over ? "day" : m.over ? "month" : y.over ? "year" : null,
    agents: [...agents.values()]
      .map((a) => ({ ...a, todayAud: round(a.todayAud), monthAud: round(a.monthAud), yearAud: round(a.yearAud) }))
      .sort((a, b) => b.monthAud - a.monthAud || b.yearAud - a.yearAud),
    days,
    limitsUpdatedBy: control.updatedBy && control.updatedBy !== "system" ? control.updatedBy : null,
    limitsUpdatedAt: control.updatedBy && control.updatedBy !== "system" ? control.updatedAt : null,
  };
  cache = { at: now.getTime(), key, value };
  return value;
}

const LIMIT_WORDS = { day: "today", month: "this month", year: "this year" } as const;

/** Whether a spend limit is stopping AI work right now, and how to say it. */
export async function spendStop(store: Store, now: Date, control?: ControlState): Promise<{ stopped: boolean; message: string }> {
  const c = control ?? (await store.getControl());
  if (c.dailyBudgetAud == null && c.monthlyBudgetAud == null && c.yearlyBudgetAud == null) return { stopped: false, message: "" };
  const s = await spendSummary(store, now);
  if (!s.stoppedBy) return { stopped: false, message: "" };
  return { stopped: true, message: `AI spend limit reached for ${LIMIT_WORDS[s.stoppedBy]}.` };
}

export const _test = { DAY_MS };
