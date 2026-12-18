import { describe, expect, it } from "vitest";
import type { AiControlResponse } from "@/lib/ai-platform/client";
import { actionsOff, withAi, type ControlRow } from "./control-panels";

const row = (agentId: string): ControlRow => ({ key: `ai.${agentId}`, label: agentId, group: "ai", type: "level", value: null, source: "ai_platform", why: "", agentId });
const ai = (over: Partial<AiControlResponse["control"]> = {}, label: "Shadow" | "Recommends" | "Decides" = "Decides"): AiControlResponse => ({
  control: { globalRecommendOnly: false, pausedAgents: {}, familiesOff: {}, dailyBudgetAud: null, updatedBy: "x", updatedAt: "2026-12-18T00:00:00Z", ...over },
  agents: [{ id: "sales", name: "Sales", paused: false, level: "L2", label, decisions24h: 0, executed24h: 0, proposed24h: 0, escalated24h: 0, costAud24h: 0, openInbox: 0, proposals30d: 0, actions: [], actionLevels: {} }],
  families: [{ family: "messages", label: "Outbound messages and calls", detail: "", off: true }, { family: "quotes", label: "Quote changes", detail: "", off: false }],
  kpis: { decisions24h: 0, autoResolvedPct: 0, openInbox: 0, overdueInbox: 0, costAud24h: 0, quarantined: 0 },
  quarantine: [],
});

describe("AI rows on a control panel", () => {
  it("shows the agent's level", () => {
    expect(withAi(row("sales"), ai()).value).toBe("Decides");
  });
  it("shows a paused agent as Shadow, which is what it does", () => {
    expect(withAi(row("sales"), ai({ pausedAgents: { sales: true } }))).toMatchObject({ value: "Shadow", why: expect.stringContaining("Paused") });
  });
  it("never guesses when the AI platform can't answer", () => {
    expect(withAi(row("sales"), "offline").value).toBe("Unknown");
    expect(withAi(row("sales"), "loading").value).toBeNull();
    expect(withAi(row("newagent"), ai()).value).toBe("Unknown");
  });
  it("reads the two that are on or off, including the roof kill switch", () => {
    expect(withAi(row("installer-assistant"), ai()).value).toBe("On");
    expect(withAi(row("roof-designer"), ai({ familiesOff: { roof: true } })).value).toBe("Off");
    expect(withAi(row("installer-assistant"), ai({ familiesOff: { roof: true } })).value).toBe("On");
  });
  it("leaves other rows alone and names the actions that are off", () => {
    const sms: ControlRow = { key: "msg.sms", label: "Text messages", group: "messages", type: "switch", value: "Off", source: "account", why: "w" };
    expect(withAi(sms, "offline")).toBe(sms);
    expect(actionsOff(ai())).toEqual(["Outbound messages and calls"]);
    expect(actionsOff("offline")).toEqual([]);
  });
});
