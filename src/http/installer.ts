import type { Context, Hono } from "hono";
import { z } from "zod";
import type { Container } from "../container.js";
import { newId, type Principal, type RecordRef } from "../core/envelope.js";
import { RECORD_TYPES, readPath } from "../core/records.js";
import { isStaff } from "../policy/policy.js";
import { turnCostAud } from "../ai/model.js";
import { agentName, spendStop } from "../ai/spend.js";
import type { InboxItem, TimelineItem } from "../store/types.js";
import { normaliseList } from "../backend/client.js";
import type { Env } from "./app.js";

/**
 * Installers on AI decisions about their own jobs (go-live P2-05 and P3-16).
 *
 * - An installer sees the AI's open proposals about records assigned to them,
 *   and can approve (as proposed or edited) or reject them.
 * - An approval runs the action as the installer, with their own sign-in, so the
 *   backend's normal rules and the installer_own_records policy apply: an
 *   installer can never do more through the AI than they could do directly.
 * - Only record changes and tasks are theirs to decide. Messages, bookings,
 *   assignments, invoices, workflows, a person's own request waiting on staff,
 *   and sale outcomes (won / lost) stay with EasyLink staff.
 * - The assistant answers an installer's questions about what the AI decided on
 *   one of their jobs, from the decisions, confirmed facts and summary on record.
 */

export const INSTALLER_ACTIONS = new Set(["update_record", "create_task"]);
const ALWAYS_STAFF_STATUSES = new Set(["WON", "LOST"]);
export const ASSISTANT_ID = "installer-assistant";

const Ref = z.object({ type: z.string().min(1).max(40), id: z.string().min(1).max(100) });

const asRef = (v: unknown): RecordRef | null => {
  const r = Ref.safeParse(v);
  return r.success ? { type: r.data.type, id: r.data.id } : null;
};
const sameRef = (a: RecordRef | null, b: RecordRef | null) => (a && b ? a.type === b.type && a.id === b.id : a === b);

/** The record an action works on, read from its input. */
export function actionTarget(action: string | null, input: Record<string, unknown> | null | undefined): RecordRef | null {
  if (!input) return null;
  if (action === "update_record") return asRef(input.record);
  if (action === "create_task") return asRef(input.about);
  return null;
}

/** Why an installer may not decide this item, or null when they may. Record access is checked separately. */
export function notInstallerDecision(item: InboxItem, input?: Record<string, unknown> | null): string | null {
  if (item.kind !== "proposal") return "Only AI proposals can be decided here.";
  if (item.status !== "open") return `This proposal is already ${item.status}.`;
  if (!item.agentId || item.requestedBy) return "This one is decided by EasyLink staff.";
  if (!item.action || !INSTALLER_ACTIONS.has(item.action)) return "This kind of action is decided by EasyLink staff.";
  if (!item.subject) return "This proposal isn't about one of your jobs.";
  const original = actionTarget(item.action, item.input);
  const chosen = input ? actionTarget(item.action, input) : original;
  if (input && !sameRef(original, chosen)) return "An edit can't move the change to a different record.";
  if (item.action === "update_record") {
    const fields = ((input ?? item.input)?.fields ?? {}) as Record<string, unknown>;
    if (ALWAYS_STAFF_STATUSES.has(String(fields.status ?? "").toUpperCase())) return "Marking a sale won or lost is decided by EasyLink staff.";
  }
  return null;
}

export function registerInstallerRoutes(app: Hono<Env>, c: Container) {
  const installerOnly = async (ctx: Context<Env>, next: () => Promise<void>) => {
    const p = ctx.get("principal");
    if (p.kind !== "installer" || isStaff(p) || !ctx.get("token")) return ctx.json({ success: false, message: "Installers only" }, 403);
    await next();
  };
  const ok = <T>(ctx: Context<Env>, data: T) => ctx.json({ success: true, message: "OK", data });
  const no = (ctx: Context<Env>, message: string, status: 400 | 403 | 404 | 409 | 503) => ctx.json({ success: false, message }, status);

  /**
   * Is this record assigned to the installer? Read with their own sign-in (backend
   * rules apply) and the record must name them as its installer; record types
   * with no installer field are never theirs here.
   */
  const assigned = async (p: Principal, token: string, ref: RecordRef | null, cache?: Map<string, Promise<boolean>>): Promise<boolean> => {
    if (!ref) return false;
    const def = RECORD_TYPES[ref.type];
    if (!def?.ownerInstallerPath) return false;
    const key = `${ref.type}:${ref.id}`;
    const hit = cache?.get(key);
    if (hit) return hit;
    const check = (async () => {
      const r = await c.backend.get(ref.type, ref.id, { token }).catch(() => null);
      if (!r?.ok || !r.data) return false;
      const owner = readPath(r.data, def.ownerInstallerPath!);
      return owner != null && String(owner) === p.id;
    })();
    cache?.set(key, check);
    return check;
  };

  /** The item, if this installer may decide it (with this input). */
  const decidable = async (ctx: Context<Env>, id: string, input?: Record<string, unknown> | null): Promise<{ item?: InboxItem; error?: string; status?: 404 | 409 }> => {
    const p = ctx.get("principal");
    const token = ctx.get("token")!;
    const item = await c.store.getInbox(id);
    if (!item) return { error: "Not found", status: 404 };
    const cache = new Map<string, Promise<boolean>>();
    const target = actionTarget(item.action, item.input);
    if (!(await assigned(p, token, item.subject, cache)) || (target && !(await assigned(p, token, target, cache)))) {
      return { error: "Not found", status: 404 };
    }
    const why = notInstallerDecision(item, input);
    if (why) return { error: why, status: 409 };
    return { item };
  };

  const view = (i: InboxItem) => ({
    id: i.id,
    title: i.title,
    agentId: i.agentId,
    agentName: i.agentId ? agentName(i.agentId) : null,
    subject: i.subject,
    action: i.action,
    input: i.input,
    reasoning: i.reasoning,
    createdAt: i.createdAt,
    dueAt: i.dueAt,
  });

  // ---------- AI proposals on the installer's own jobs ----------
  app.get("/v1/ai/my/inbox", installerOnly, async (ctx) => {
    const p = ctx.get("principal");
    const token = ctx.get("token")!;
    const open = await c.store.listInbox({ status: "open", kind: "proposal", limit: 5000 });
    const candidates = open.filter((i) => !notInstallerDecision(i));
    const cache = new Map<string, Promise<boolean>>();
    const subjects = [...new Map(candidates.map((i) => [`${i.subject!.type}:${i.subject!.id}`, i.subject!])).values()].slice(0, 300);
    // A few backend reads at a time.
    for (let k = 0; k < subjects.length; k += 8) await Promise.all(subjects.slice(k, k + 8).map((s) => assigned(p, token, s, cache)));
    const mine: InboxItem[] = [];
    for (const i of candidates) {
      const key = `${i.subject!.type}:${i.subject!.id}`;
      if (!cache.has(key) || !(await cache.get(key))) continue;
      const target = actionTarget(i.action, i.input);
      if (target && !(await assigned(p, token, target, cache))) continue;
      mine.push(i);
    }
    mine.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
    return ok(ctx, mine.map(view));
  });

  app.post("/v1/ai/my/inbox/:id/approve", installerOnly, async (ctx) => {
    const body = z.object({ input: z.record(z.unknown()).optional() }).safeParse(await ctx.req.json().catch(() => ({})));
    if (!body.success) return no(ctx, "Invalid request", 400);
    const d = await decidable(ctx, ctx.req.param("id") ?? "", body.data.input ?? null);
    if (!d.item) return no(ctx, d.error!, d.status!);
    try {
      const res = await c.actions.approve(d.item.id, ctx.get("principal"), body.data.input, { token: ctx.get("token")! });
      return ok(ctx, res);
    } catch (e) {
      return no(ctx, (e as Error).message, 409);
    }
  });

  app.post("/v1/ai/my/inbox/:id/reject", installerOnly, async (ctx) => {
    const body = z.object({ reason: z.string().trim().min(2).max(1000) }).safeParse(await ctx.req.json().catch(() => null));
    if (!body.success) return no(ctx, "Say briefly why", 400);
    const d = await decidable(ctx, ctx.req.param("id") ?? "");
    if (!d.item) return no(ctx, d.error!, d.status!);
    try {
      return ok(ctx, await c.actions.reject(d.item.id, ctx.get("principal"), body.data.reason));
    } catch (e) {
      return no(ctx, (e as Error).message, 404);
    }
  });

  // ---------- SMS, calls and voicemail on all the installer's jobs (Inbox) ----------
  app.get("/v1/ai/my/conversations", installerOnly, async (ctx) => {
    const p = ctx.get("principal");
    const token = ctx.get("token")!;
    const r = await c.backend.list("lead", { assignedToId: p.id, limit: 200 }, { token }).catch(() => null);
    if (!r?.ok) return no(ctx, "Couldn't load your jobs", 503);
    // The backend already returns only this installer's leads; check the owner again anyway.
    const leads = (normaliseList(r.data) as Record<string, unknown>[])
      .filter((l) => String(l.assignedToId ?? "") === p.id)
      .slice(0, 150);
    const KINDS = new Set(["message", "call"]);
    const out: { id: string; at: string; kind: string; title: string; detail: string | null; who: string; lead: { id: string; name: string } }[] = [];
    for (let k = 0; k < leads.length; k += 10) {
      const batch = leads.slice(k, k + 10);
      const lines = await Promise.all(batch.map((l) => c.store.listTimeline({ type: "lead", id: String(l.id) }, 60).catch(() => [] as TimelineItem[])));
      batch.forEach((l, i) => {
        for (const t of lines[i] ?? []) {
          if (!KINDS.has(t.kind) || t.audience !== "related") continue;
          out.push({
            id: t.id,
            at: t.at,
            kind: t.kind,
            title: t.title,
            detail: t.detail ?? null,
            // Incoming messages are logged by the contact centre; the sender is the customer.
            who: /received$|^Voicemail$/.test(t.title) ? String(l.customerName ?? "Customer") : t.actor.id === p.id ? "You" : t.actor.name ?? (t.actor.kind === "agent" ? "EasyLink AI" : "EasyLink"),
            lead: { id: String(l.id), name: String(l.customerName ?? "Customer") },
          });
        }
      });
    }
    out.sort((a, b) => b.at.localeCompare(a.at));
    return ok(ctx, out.slice(0, 200));
  });

  // ---------- what the AI decided on one of their jobs ----------
  app.get("/v1/ai/my/decisions", installerOnly, async (ctx) => {
    const ref = asRef({ type: ctx.req.query("type"), id: ctx.req.query("id") });
    if (!(await assigned(ctx.get("principal"), ctx.get("token")!, ref))) return no(ctx, "Not found", 404);
    const decisions = await c.store.listDecisions({ subject: ref!, limit: 30 });
    return ok(
      ctx,
      decisions
        .filter((d) => d.agentId !== ASSISTANT_ID)
        .map((d) => ({ id: d.id, agentName: agentName(d.agentId), summary: d.reasoningSummary, action: d.action, outcome: d.outcome, createdAt: d.createdAt })),
    );
  });

  app.post("/v1/ai/my/ask", installerOnly, async (ctx) => {
    const body = z.object({ record: Ref, question: z.string().trim().min(3).max(500) }).safeParse(await ctx.req.json().catch(() => null));
    if (!body.success) return no(ctx, "Ask a question about one of your jobs", 400);
    const p = ctx.get("principal");
    const ref = { type: body.data.record.type, id: body.data.record.id };
    if (!(await assigned(p, ctx.get("token")!, ref))) return no(ctx, "Not found", 404);
    const control = await c.store.getControl();
    if (control.pausedAgents[ASSISTANT_ID]) return no(ctx, "The assistant is switched off by EasyLink.", 503);
    const budget = await spendStop(c.store, new Date(), control);
    if (budget.stopped) return no(ctx, budget.message, 503);

    const [decisions, facts, summary, open] = await Promise.all([
      c.store.listDecisions({ subject: ref, limit: 20 }),
      c.store.listFacts(ref),
      c.store.getSummary(ref),
      c.store.listInbox({ status: "open", kind: "proposal", limit: 5000 }),
    ]);
    const context = {
      record: ref,
      summary: summary ? { headline: summary.headline, text: summary.text, openItems: summary.openItems, risks: summary.risks } : null,
      confirmedFacts: facts.filter((f) => f.confirmed).map((f) => f.statement),
      decisions: decisions
        .filter((d) => d.agentId !== ASSISTANT_ID)
        .map((d) => ({ when: d.createdAt, agent: agentName(d.agentId), action: d.action, outcome: d.outcome, why: d.reasoningSummary })),
      waitingOnYou: open.filter((i) => i.subject?.type === ref.type && i.subject.id === ref.id && !notInstallerDecision(i)).map((i) => ({ title: i.title, why: i.reasoning })),
    };
    const system = [
      "You help a solar installer working with EasyLink Solar understand what EasyLink's AI agents decided about one of their jobs.",
      "Answer only from the JSON record given. If it doesn't say, say you don't know and suggest asking EasyLink staff.",
      "Plain Australian English, short: a few sentences. Don't invent prices, dates, people or contact details.",
      "You can't change anything; to act on a proposal the installer uses Approve, Edit or Reject in their AI inbox.",
    ].join(" ");
    const turn = await c.model.converse({
      tier: "fast",
      system,
      messages: [{ role: "user", text: `Job record:\n${JSON.stringify(context).slice(0, 24000)}\n\nQuestion: ${body.data.question}` }],
      maxTokens: 700,
    });
    const answer = turn.text.trim() || "I couldn't find an answer in this job's record. Ask EasyLink staff.";
    await c.store.putDecision({
      id: newId("dec_"),
      agentId: ASSISTANT_ID,
      eventId: null,
      subject: ref,
      reasoningSummary: `Answered installer ${p.id}: ${body.data.question.slice(0, 200)}`,
      action: null,
      autonomyLevel: null,
      outcome: "no_action",
      approverId: null,
      costAud: Math.round(turnCostAud("fast", turn) * 10000) / 10000,
      contextHash: null,
      createdAt: new Date().toISOString(),
    });
    return ok(ctx, { answer });
  });
}
