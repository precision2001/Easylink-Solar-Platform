import { createHash } from "node:crypto";
import type { ModelClient } from "./model.js";
import { turnCostAud } from "./model.js";

/**
 * Signal Master. Shadow by default: it drafts tasks, emails, texts and call
 * scripts, and it never sends them. Live mode (SIGNAL_MASTER_LIVE=1) may
 * create a staff task. Sending stays with a person, through the existing
 * approval, policy, Spam Act and Do Not Call checks.
 *
 * A plan is skipped when the same signal has already been planned, and when
 * today's spend for this agent has hit SIGNAL_MASTER_DAILY_CAP_AUD (default $5).
 */

export type Draft = { kind: "task" | "email" | "sms" | "call_script"; title: string; body: string };
export type MasterPlan = { title: string; plan: string; reasoning: string; drafts: Draft[]; campaigns: string[] };

export type MemoryNote = { summary: string; notes: string };
export type SignalMemory = {
  get(scope: "lead" | "suburb" | "learning", id: string): Promise<MemoryNote | null>;
  put(scope: "lead" | "suburb" | "learning", id: string, note: MemoryNote): Promise<void>;
  lastHash(leadId: string): Promise<string | null>;
  save(leadId: string | null, suburb: string | null, hash: string, plan: MasterPlan): Promise<void>;
};

const CAP = 2_000;
const DRAFTS = new Set(["task", "email", "sms", "call_script"]);

export function signalMasterLive(): boolean {
  return process.env.SIGNAL_MASTER_LIVE === "1";
}

export function dailyCapAud(): number {
  const n = Number(process.env.SIGNAL_MASTER_DAILY_CAP_AUD ?? 5);
  return Number.isFinite(n) && n > 0 ? n : 5;
}

export function materialHash(signal: { type: string; leadId?: string | null; suburb?: string | null; detail?: string | null }): string {
  return createHash("sha256").update([signal.type, signal.leadId ?? "", signal.suburb ?? "", signal.detail ?? ""].join("|")).digest("hex").slice(0, 16);
}

export function compactMemory(notes: string): MemoryNote {
  const clean = notes.trim();
  if (clean.length <= CAP) return { summary: clean.split("\n")[0]?.slice(0, 180) ?? "", notes: clean };
  const tail = clean.slice(-CAP);
  return { summary: `Earlier notes compacted. Latest: ${tail.split("\n").slice(-3).join(" ").slice(0, 180)}`, notes: tail };
}

export function parsePlan(text: string): MasterPlan | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const row = JSON.parse(match[0]) as { title?: unknown; plan?: unknown; reasoning?: unknown; drafts?: unknown; campaigns?: unknown };
    if (typeof row.title !== "string" || typeof row.plan !== "string") return null;
    const drafts: Draft[] = [];
    if (Array.isArray(row.drafts)) {
      for (const item of row.drafts) {
        if (!item || typeof item !== "object") continue;
        const d = item as { kind?: unknown; title?: unknown; body?: unknown };
        if (typeof d.kind !== "string" || !DRAFTS.has(d.kind)) continue;
        if (typeof d.title !== "string" || typeof d.body !== "string") continue;
        drafts.push({ kind: d.kind as Draft["kind"], title: d.title.slice(0, 140), body: d.body.slice(0, 2000) });
      }
    }
    const campaigns = Array.isArray(row.campaigns) ? row.campaigns.filter((c): c is string => typeof c === "string").slice(0, 8) : [];
    return { title: row.title.slice(0, 140), plan: row.plan.slice(0, 2000), reasoning: typeof row.reasoning === "string" ? row.reasoning.slice(0, 2000) : "", drafts, campaigns };
  } catch {
    return null;
  }
}

export function learningLine(outcome: "won" | "lost", tried: string): string {
  return `${outcome}: ${tried.replace(/\s+/g, " ").trim().slice(0, 240)}`;
}

const PROMPT = `You are Signal Master for EasyLink Solar. You plan. You do not contact the customer.
Reply with JSON only: {"title":"","plan":"","reasoning":"","drafts":[{"kind":"task|email|sms|call_script","title":"","body":""}],"campaigns":[]}
kind "send" is not allowed. Drafts wait for a person. Use the memory. If nothing changed, say so in the plan.
Suburb plans must not name a customer.`;

export async function runSignalMaster(input: {
  model: ModelClient;
  memory: SignalMemory;
  signal: { type: string; leadId?: string | null; suburb?: string | null; detail?: string | null };
  spentTodayAud: number;
  now?: Date;
}): Promise<{ planned: boolean; reason: string; plan: MasterPlan | null; costAud: number }> {
  if (input.spentTodayAud >= dailyCapAud()) return { planned: false, reason: "daily cap", plan: null, costAud: 0 };
  const hash = materialHash(input.signal);
  const leadId = input.signal.leadId ?? null;
  if (leadId && (await input.memory.lastHash(leadId)) === hash) return { planned: false, reason: "unchanged", plan: null, costAud: 0 };

  const [lead, suburb, learning] = await Promise.all([
    leadId ? input.memory.get("lead", leadId) : null,
    input.signal.suburb ? input.memory.get("suburb", input.signal.suburb) : null,
    input.memory.get("learning", "global"),
  ]);
  const context = [
    `Signal: ${input.signal.type}`,
    input.signal.detail ? `Detail: ${input.signal.detail}` : "",
    leadId ? `Lead memory: ${lead?.summary ?? "none"}` : "",
    input.signal.suburb ? `Suburb memory (${input.signal.suburb}): ${suburb?.summary ?? "none"}` : "",
    `What has worked before: ${learning?.summary ?? "none"}`,
    signalMasterLive() ? "Live mode is on. Still draft only; a person approves anything that leaves the building." : "Shadow mode. Draft only.",
  ]
    .filter(Boolean)
    .join("\n");

  const turn = await input.model.converse({ tier: "fast", system: PROMPT, messages: [{ role: "user", text: context }], maxTokens: 600 });
  const costAud = turnCostAud("fast", turn);
  const plan = parsePlan(turn.text);
  if (!plan) return { planned: false, reason: "unreadable", plan: null, costAud };

  if (leadId) {
    const notes = compactMemory(`${lead?.notes ?? ""}\n${input.now?.toISOString() ?? ""} ${input.signal.type}: ${plan.title}`);
    await input.memory.put("lead", leadId, notes);
  }
  if (input.signal.suburb) {
    const notes = compactMemory(`${suburb?.notes ?? ""}\n${plan.campaigns.join("; ") || plan.title}`);
    await input.memory.put("suburb", input.signal.suburb, notes);
  }
  await input.memory.save(leadId, input.signal.suburb ?? null, hash, plan);
  return { planned: true, reason: "drafted", plan, costAud };
}

const localNotes = new Map<string, MemoryNote>();
const localPlans = new Map<string, string>();

/** Uses the backend tables when the service token is set, and a process-local map otherwise. */
export function backendSignalMemory(): SignalMemory {
  const base = process.env.BACKEND_API_BASE_URL?.replace(/\/$/, "");
  const token = process.env.AI_SERVICE_TOKEN;
  if (!base || !token) {
    return {
      async get(scope, id) {
        return localNotes.get(`${scope}:${id}`) ?? null;
      },
      async put(scope, id, note) {
        localNotes.set(`${scope}:${id}`, note);
      },
      async lastHash(leadId) {
        return localPlans.get(leadId) ?? null;
      },
      async save(leadId, _suburb, hash, plan) {
        if (leadId) localPlans.set(leadId, hash);
        void plan;
      },
    };
  }
  const headers = { Authorization: `Bearer ${token}`, Accept: "application/json", "Content-Type": "application/json" };
  return {
    async get(scope, id) {
      const url = `${base}/leads/signal-master/memory?scope=${encodeURIComponent(scope)}&scopeId=${encodeURIComponent(id)}`;
      const res = await fetch(url, { headers, cache: "no-store" }).catch(() => null);
      if (!res?.ok) return localNotes.get(`${scope}:${id}`) ?? null;
      const body = (await res.json().catch(() => null)) as { data?: MemoryNote | null } | null;
      return body?.data ?? null;
    },
    async put(scope, id, note) {
      localNotes.set(`${scope}:${id}`, note);
      await fetch(`${base}/leads/signal-master/memory`, { method: "POST", headers, body: JSON.stringify({ scope, scopeId: id, notes: note.notes }) }).catch(() => undefined);
    },
    async lastHash(leadId) {
      const res = await fetch(`${base}/leads/${encodeURIComponent(leadId)}/signal-master`, { headers, cache: "no-store" }).catch(() => null);
      const body = (await res?.json().catch(() => null)) as { data?: { plan?: { materialHash?: string } | null } } | null;
      return body?.data?.plan?.materialHash ?? localPlans.get(leadId) ?? null;
    },
    async save(leadId, suburb, hash, plan) {
      if (leadId) localPlans.set(leadId, hash);
      await fetch(`${base}/leads/signal-master/plan`, {
        method: "POST",
        headers,
        body: JSON.stringify({ text: JSON.stringify(plan), leadId, suburb, materialHash: hash }),
      }).catch(() => undefined);
    },
  };
}

/** Writes the won/lost line into learning memory. Uses the backend outcome route when the service token is set. */
export async function recordSignalOutcome(leadId: string, outcome: "won" | "lost", tried: string) {
  const base = process.env.BACKEND_API_BASE_URL?.replace(/\/$/, "");
  const token = process.env.AI_SERVICE_TOKEN;
  if (base && token) {
    await fetch(`${base}/leads/${encodeURIComponent(leadId)}/signal-master/outcome`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ outcome, tried }),
    }).catch(() => undefined);
    return;
  }
  await rememberOutcome(backendSignalMemory(), leadId, outcome, tried);
}

export async function rememberOutcome(memory: SignalMemory, leadId: string, outcome: "won" | "lost", tried: string) {
  const line = learningLine(outcome, tried);
  const current = await memory.get("learning", "global");
  const packed = compactMemory(`${current?.notes ?? ""}\n${line}`);
  await memory.put("learning", "global", packed);
  const lead = await memory.get("lead", leadId);
  await memory.put("lead", leadId, compactMemory(`${lead?.notes ?? ""}\n${line}`));
  return line;
}
