import { describe, expect, it } from "vitest";
import { FakeModel } from "../src/ai/model.js";
import { agentsForEvent } from "../src/ai/agents.js";
import { compactMemory, materialHash, rememberOutcome, runSignalMaster, type SignalMemory, type MemoryNote, type MasterPlan } from "../src/ai/signal-master.js";

function memory(): SignalMemory & { plans: { hash: string; plan: MasterPlan }[]; notes: Map<string, MemoryNote> } {
  const notes = new Map<string, MemoryNote>();
  const plans: { hash: string; plan: MasterPlan }[] = [];
  return {
    notes,
    plans,
    async get(scope, id) {
      return notes.get(`${scope}:${id}`) ?? null;
    },
    async put(scope, id, note) {
      notes.set(`${scope}:${id}`, note);
    },
    async lastHash() {
      return plans.at(-1)?.hash ?? null;
    },
    async save(_leadId, _suburb, hash, plan) {
      plans.push({ hash, plan });
    },
  };
}

const planJson = JSON.stringify({
  title: "Draft a morning call",
  plan: "Task the owner to call. Do not send anything.",
  reasoning: "The quote was opened at home on a second device.",
  drafts: [
    { kind: "task", title: "Call about the quote", body: "They opened it at home." },
    { kind: "send", title: "Send now", body: "Hi" },
    { kind: "email", title: "Draft follow-up", body: "For approval only." },
  ],
  campaigns: ["Castle Hill group buy"],
});

describe("Signal Master", () => {
  it("wakes on signal events and a quiet-lead sweep, not on every timer", () => {
    expect(agentsForEvent("quote.viewed").some((a) => a.id === "signal_master")).toBe(true);
    expect(agentsForEvent("signal.raised").some((a) => a.id === "signal_master")).toBe(true);
    expect(agentsForEvent("timer.fired").some((a) => a.id === "signal_master")).toBe(true);
    const agent = agentsForEvent("timer.fired").find((a) => a.id === "signal_master")!;
    expect(agent.actions).not.toContain("send_message");
    expect(agent.actions).not.toContain("place_call");
    expect(agent.wakeIf?.({ type: "timer.fired", data: { job: "other" } } as never)).toBe(false);
    expect(agent.wakeIf?.({ type: "timer.fired", data: { job: "signal_master" } } as never)).toBe(true);
  });

  it("drafts from a mocked model, drops a send, and does not replan the same signal", async () => {
    const model = new FakeModel([{ text: planJson }, { text: planJson }]);
    const mem = memory();
    const first = await runSignalMaster({
      model,
      memory: mem,
      signal: { type: "quote.viewed", leadId: "l1", suburb: "Castle Hill", detail: "q1" },
      spentTodayAud: 0,
    });
    expect(first.planned).toBe(true);
    expect(first.plan?.drafts.map((d) => d.kind)).toEqual(["task", "email"]);
    expect(first.costAud).toBeGreaterThan(0);
    expect(model.calls).toHaveLength(1);

    const again = await runSignalMaster({
      model,
      memory: mem,
      signal: { type: "quote.viewed", leadId: "l1", suburb: "Castle Hill", detail: "q1" },
      spentTodayAud: 0,
    });
    expect(again.planned).toBe(false);
    expect(again.reason).toBe("unchanged");
    expect(model.calls).toHaveLength(1);
  });

  it("does not call the model once the daily cap is reached, and compacts what it learns", async () => {
    const model = new FakeModel([{ text: planJson }]);
    const mem = memory();
    const stopped = await runSignalMaster({
      model,
      memory: mem,
      signal: { type: "signal.raised", leadId: "l1", detail: "cluster" },
      spentTodayAud: 5,
    });
    expect(stopped.reason).toBe("daily cap");
    expect(model.calls).toHaveLength(0);

    await rememberOutcome(mem, "l1", "won", "Morning call after a second device opened the quote");
    const learned = await mem.get("learning", "global");
    expect(learned?.notes).toMatch(/^won:/);
    const packed = compactMemory("x".repeat(3000));
    expect(packed.notes.length).toBeLessThanOrEqual(2000);
    expect(packed.summary).toMatch(/compacted/);
    expect(materialHash({ type: "a", leadId: "1" })).toHaveLength(16);
  });
});
