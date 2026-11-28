import { beforeEach, describe, expect, it } from "vitest";
import { MemoryStore } from "../src/store/memory.js";
import { DEFAULT_CONTROL, type AiDecision } from "../src/store/types.js";
import { addDays, clearSpendCache, spendStop, spendSummary, sydneyDay, sydneyDayStart } from "../src/ai/spend.js";
import { createApp } from "../src/http/app.js";
import { setup } from "./helpers.js";

const admin = { authorization: "Bearer admin", "content-type": "application/json" };

let n = 0;
const dec = (agentId: string, createdAt: string, costAud: number): AiDecision => ({
  id: `dec_${++n}`,
  agentId,
  eventId: null,
  subject: null,
  reasoningSummary: "",
  action: null,
  autonomyLevel: null,
  outcome: "no_action",
  approverId: null,
  costAud,
  contextHash: null,
  createdAt,
});

// Sun 29 Nov 2026, 3:30 pm in Sydney (UTC+11).
const NOW = new Date("2026-11-29T04:30:00.000Z");

describe("Sydney days", () => {
  it("puts an instant on the right Sydney day, in and out of daylight saving", () => {
    expect(sydneyDay(new Date("2026-11-28T13:00:00Z"))).toBe("2026-11-29"); // midnight AEDT
    expect(sydneyDay(new Date("2026-11-28T12:59:59Z"))).toBe("2026-11-28");
    expect(sydneyDay(new Date("2026-06-30T14:00:00Z"))).toBe("2026-07-01"); // midnight AEST
  });
  it("finds the instant a Sydney day starts", () => {
    expect(sydneyDayStart("2026-11-29").toISOString()).toBe("2026-11-28T13:00:00.000Z");
    expect(sydneyDayStart("2026-07-01").toISOString()).toBe("2026-06-30T14:00:00.000Z");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("spendSummary", () => {
  beforeEach(() => clearSpendCache());

  it("adds up today, this month and this year by agent", async () => {
    const store = new MemoryStore();
    await store.putDecision(dec("concierge", "2026-11-29T01:00:00.000Z", 1.5)); // today
    await store.putDecision(dec("roof-designer", "2026-11-28T14:00:00.000Z", 2)); // today (1 am Sydney)
    await store.putDecision(dec("sales", "2026-11-28T12:00:00.000Z", 4)); // yesterday in Sydney
    await store.putDecision(dec("concierge", "2026-10-10T02:00:00.000Z", 10)); // last month
    await store.putDecision(dec("concierge", "2025-12-30T02:00:00.000Z", 99)); // last year
    const s = await spendSummary(store, NOW);
    expect(s.today).toMatchObject({ day: "2026-11-29", spentAud: 3.5, runs: 2, limitAud: null, over: false });
    expect(s.month).toMatchObject({ month: "2026-11", spentAud: 7.5, runs: 3 });
    expect(s.year).toMatchObject({ year: "2026", spentAud: 17.5, runs: 4 });
    expect(s.agents.find((a) => a.agentId === "concierge")).toMatchObject({ name: "Concierge", todayAud: 1.5, monthAud: 1.5, yearAud: 11.5 });
    expect(s.agents.find((a) => a.agentId === "roof-designer")?.name).toBe("Roof designer");
    expect(s.days).toHaveLength(30);
    expect(s.days.at(-1)).toMatchObject({ day: "2026-11-29", aud: 3.5 });
    expect(s.days.at(-2)).toMatchObject({ day: "2026-11-28", aud: 4 });
  });

  it("keeps finished days once and never counts a decision twice", async () => {
    const store = new MemoryStore();
    await store.putDecision(dec("sales", "2026-11-20T02:00:00.000Z", 4));
    await spendSummary(store, NOW);
    expect(store.spendMeta).toEqual({ rolledThrough: "2026-11-28" });
    clearSpendCache();
    const again = await spendSummary(store, new Date(NOW.getTime() + 60_000));
    expect(again.month.spentAud).toBe(4);
    // The next day rolls today's spend into a finished day.
    await store.putDecision(dec("sales", "2026-11-29T05:00:00.000Z", 1));
    clearSpendCache();
    const tomorrow = await spendSummary(store, new Date("2026-11-30T04:30:00.000Z"));
    expect(tomorrow.today.spentAud).toBe(0);
    expect(tomorrow.month.spentAud).toBe(5);
  });

  it("reports which limit is stopping work, day before month before year", async () => {
    const store = new MemoryStore();
    await store.putDecision(dec("concierge", "2026-11-29T01:00:00.000Z", 3));
    await store.putDecision(dec("concierge", "2026-11-10T01:00:00.000Z", 20));
    expect((await spendStop(store, NOW)).stopped).toBe(false);

    await store.putControl({ ...DEFAULT_CONTROL, monthlyBudgetAud: 20, updatedBy: "usr_admin", updatedAt: "2026-11-29T00:00:00.000Z" });
    clearSpendCache();
    expect(await spendStop(store, NOW)).toEqual({ stopped: true, message: "AI spend limit reached for this month." });

    await store.putControl({ ...DEFAULT_CONTROL, dailyBudgetAud: 2, monthlyBudgetAud: 20, updatedBy: "usr_admin", updatedAt: "2026-11-29T00:01:00.000Z" });
    clearSpendCache();
    const s = await spendSummary(store, NOW);
    expect(s.stoppedBy).toBe("day");
    expect(s.today).toMatchObject({ limitAud: 2, leftAud: 0, over: true });
    expect(s.month).toMatchObject({ limitAud: 20, over: true });
    expect(s.year.limitAud).toBeNull();
  });
});

describe("spend API", () => {
  beforeEach(() => clearSpendCache());

  it("only an owner named in the control state can see spend or change limits", async () => {
    const { c, backend } = setup();
    const app = createApp(c);
    backend.users.set("admin", { id: "usr_admin", role: "ADMIN", email: "Owner@Example.test" });
    backend.users.set("staff2", { id: "usr_staff2", role: "ADMIN", email: "rep@example.test" });
    const rep = { authorization: "Bearer staff2", "content-type": "application/json" };
    // Nobody is an owner until one is named.
    expect((await app.request("/v1/ai/spend", { headers: admin })).status).toBe(403);
    await c.store.putControl({ ...(await c.store.getControl()), ownerEmails: ["owner@example.test"] });
    expect((await app.request("/v1/ai/spend", { headers: admin })).status).toBe(200);
    expect((await (await app.request("/v1/ai/spend/access", { headers: admin })).json()).data).toEqual({ owner: true });
    const blocked = await app.request("/v1/ai/spend", { headers: rep });
    expect(blocked.status).toBe(403);
    expect((await blocked.json()).code).toBe("OWNER_ONLY");
    expect((await (await app.request("/v1/ai/spend/access", { headers: rep })).json()).data).toEqual({ owner: false });
    expect((await app.request("/v1/ai/control/budget", { method: "PUT", headers: rep, body: JSON.stringify({ dailyBudgetAud: 1 }) })).status).toBe(403);
    // Saving limits keeps the owner list.
    expect((await app.request("/v1/ai/control/budget", { method: "PUT", headers: admin, body: JSON.stringify({ dailyBudgetAud: 30 }) })).status).toBe(200);
    expect((await c.store.getControl()).ownerEmails).toEqual(["owner@example.test"]);
  });

  it("the owner sets day, month and year limits one at a time and reads spend", async () => {
    const { c, backend } = setup();
    backend.users.set("admin", { id: "usr_admin", role: "ADMIN", email: "owner@example.test" });
    await c.store.putControl({ ...(await c.store.getControl()), ownerEmails: ["owner@example.test"] });
    const app = createApp(c);
    const put = (body: unknown) => app.request("/v1/ai/control/budget", { method: "PUT", headers: admin, body: JSON.stringify(body) });
    expect((await put({ dailyBudgetAud: 25 })).status).toBe(200);
    expect((await put({ monthlyBudgetAud: 400, yearlyBudgetAud: 3000 })).status).toBe(200);
    expect((await put({ dailyBudgetAud: -1 })).status).toBe(400);
    const r = await app.request("/v1/ai/spend?fresh=1", { headers: admin });
    expect(r.status).toBe(200);
    const s = (await r.json()).data;
    expect(s.today.limitAud).toBe(25);
    expect(s.month.limitAud).toBe(400);
    expect(s.year.limitAud).toBe(3000);
    expect((await put({ dailyBudgetAud: null })).status).toBe(200);
    const after = (await (await app.request("/v1/ai/spend?fresh=1", { headers: admin })).json()).data;
    expect(after.today.limitAud).toBeNull();
    expect(after.month.limitAud).toBe(400);
  });

  it("is closed to installers", async () => {
    const app = createApp(setup().c);
    expect((await app.request("/v1/ai/spend", { headers: { authorization: "Bearer inst" } })).status).toBe(403);
  });
});
