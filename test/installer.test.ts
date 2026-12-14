import { describe, expect, it } from "vitest";
import { createApp } from "../src/http/app.js";
import { notInstallerDecision } from "../src/http/installer.js";
import type { InboxItem } from "../src/store/types.js";
import { setup } from "./helpers.js";

const H = (token: string) => ({ Authorization: `Bearer ${token}`, "Content-Type": "application/json" });

const proposal = (over: Partial<InboxItem> = {}): InboxItem => ({
  id: "inb_1",
  kind: "proposal",
  status: "open",
  title: "Move Priya's lead to Contacted",
  agentId: "concierge",
  subject: { type: "lead", id: "ld_1" },
  action: "update_record",
  input: { record: { type: "lead", id: "ld_1" }, fields: { status: "CONTACTED" } },
  reasoning: "Priya replied to the quote email.",
  createdAt: "2026-10-21T01:00:00Z",
  dueAt: "2026-10-22T01:00:00Z",
  decisionId: "dec_1",
  resolvedBy: null,
  resolvedAt: null,
  resolution: null,
  editedInput: null,
  ...over,
});

async function seeded() {
  const s = setup();
  await s.store.putInbox(proposal());
  await s.store.putInbox(proposal({ id: "inb_other", subject: { type: "lead", id: "ld_2" }, input: { record: { type: "lead", id: "ld_2" }, fields: { status: "CONTACTED" } } }));
  await s.store.putInbox(proposal({ id: "inb_msg", action: "send_message", input: { to: { record: { type: "lead", id: "ld_1" } }, body: "Hi" } }));
  await s.store.putInbox(proposal({ id: "inb_won", input: { record: { type: "lead", id: "ld_1" }, fields: { status: "WON" } } }));
  return { ...s, app: createApp(s.c) };
}

describe("installer decisions on AI proposals", () => {
  it("shows an installer only the record changes and tasks on their own jobs", async () => {
    const { app } = await seeded();
    const r = await app.request("/v1/ai/my/inbox", { headers: H("inst") });
    expect(r.status).toBe(200);
    const body = (await r.json()) as { data: { id: string }[] };
    expect(body.data.map((i) => i.id)).toEqual(["inb_1"]);
    expect((await app.request("/v1/ai/my/inbox", { headers: H("cust") })).status).toBe(403);
    expect((await app.request("/v1/ai/my/inbox", { headers: H("admin") })).status).toBe(403);
    // The staff inbox stays staff-only.
    expect((await app.request("/v1/ai/inbox", { headers: H("inst") })).status).toBe(403);
  });

  it("approves with an edit, running as the installer with their own sign-in", async () => {
    const { app, backend, store } = await seeded();
    const r = await app.request("/v1/ai/my/inbox/inb_1/approve", {
      method: "POST",
      headers: H("inst"),
      body: JSON.stringify({ input: { record: { type: "lead", id: "ld_1" }, fields: { status: "QUOTED" } } }),
    });
    expect(r.status).toBe(200);
    expect(backend.records.get("lead")?.get("ld_1")?.status).toBe("QUOTED");
    const item = await store.getInbox("inb_1");
    expect(item?.status).toBe("approved");
    expect(item?.resolution).toBe("approved_with_edits");
    expect(item?.resolvedBy).toBe("usr_inst_1");
  });

  it("refuses other installers' jobs, staff-only actions and edits that change the record", async () => {
    const { app, backend } = await seeded();
    const post = (id: string, body: unknown) => app.request(`/v1/ai/my/inbox/${id}/approve`, { method: "POST", headers: H("inst"), body: JSON.stringify(body) });
    expect((await post("inb_other", {})).status).toBe(404);
    expect((await post("inb_msg", {})).status).toBe(409);
    expect((await post("inb_won", {})).status).toBe(409);
    expect((await post("inb_1", { input: { record: { type: "lead", id: "ld_2" }, fields: { status: "LOST" } } })).status).toBe(409);
    expect((await post("inb_1", { input: { record: { type: "lead", id: "ld_1" }, fields: { status: "won" } } })).status).toBe(409);
    expect(backend.records.get("lead")?.get("ld_2")?.status).toBe("NEW");
    expect(backend.records.get("lead")?.get("ld_1")?.status).toBe("NEW");
  });

  it("rejects with a reason", async () => {
    const { app, store } = await seeded();
    const bad = await app.request("/v1/ai/my/inbox/inb_1/reject", { method: "POST", headers: H("inst"), body: JSON.stringify({}) });
    expect(bad.status).toBe(400);
    const r = await app.request("/v1/ai/my/inbox/inb_1/reject", { method: "POST", headers: H("inst"), body: JSON.stringify({ reason: "Not contacted yet" }) });
    expect(r.status).toBe(200);
    expect((await store.getInbox("inb_1"))?.status).toBe("rejected");
  });

  it("keeps a person's own request waiting on staff out of the installer's hands", () => {
    expect(notInstallerDecision(proposal({ requestedBy: { kind: "installer", id: "usr_inst_1", roles: [], on_behalf_of: null } }))).toMatch(/staff/);
    expect(notInstallerDecision(proposal({ action: "assign_installer" }))).toMatch(/staff/);
    expect(notInstallerDecision(proposal())).toBeNull();
  });
});

describe("installer AI assistant", () => {
  it("answers about the installer's own job from the record, and logs the cost", async () => {
    const s = setup([{ text: "The concierge moved it because Priya replied to your quote." }]);
    const app = createApp(s.c);
    await s.store.putDecision({
      id: "dec_1",
      agentId: "concierge",
      eventId: null,
      subject: { type: "lead", id: "ld_1" },
      reasoningSummary: "Priya replied to the quote email.",
      action: "update_record",
      autonomyLevel: null,
      outcome: "proposed",
      approverId: null,
      costAud: 0.01,
      contextHash: null,
      createdAt: "2026-10-21T01:00:00Z",
    });
    const list = await app.request("/v1/ai/my/decisions?type=lead&id=ld_1", { headers: H("inst") });
    expect(((await list.json()) as { data: unknown[] }).data).toHaveLength(1);
    expect((await app.request("/v1/ai/my/decisions?type=lead&id=ld_2", { headers: H("inst") })).status).toBe(404);

    const r = await app.request("/v1/ai/my/ask", { method: "POST", headers: H("inst"), body: JSON.stringify({ record: { type: "lead", id: "ld_1" }, question: "Why did the AI change this lead?" }) });
    expect(r.status).toBe(200);
    expect(((await r.json()) as { data: { answer: string } }).data.answer).toMatch(/replied/);
    expect(s.model.calls[0]?.messages[0]).toMatchObject({ role: "user" });
    const logged = await s.store.listDecisions({ agentId: "installer-assistant" });
    expect(logged).toHaveLength(1);
    expect(logged[0]!.costAud).toBeGreaterThan(0);

    const other = await app.request("/v1/ai/my/ask", { method: "POST", headers: H("inst"), body: JSON.stringify({ record: { type: "lead", id: "ld_2" }, question: "What happened here?" }) });
    expect(other.status).toBe(404);
  });

  it("stops when EasyLink pauses the assistant", async () => {
    const s = setup();
    const app = createApp(s.c);
    const ctl = await s.store.getControl();
    await s.store.putControl({ ...ctl, pausedAgents: { ...ctl.pausedAgents, "installer-assistant": true } });
    const r = await app.request("/v1/ai/my/ask", { method: "POST", headers: H("inst"), body: JSON.stringify({ record: { type: "lead", id: "ld_1" }, question: "Why?" }) });
    expect(r.status).toBe(503);
  });
});

describe("installer messages across jobs", () => {
  it("lists SMS and calls on the installer's own jobs only, incoming messages as from the customer", async () => {
    const s = setup();
    const app = createApp(s.c);
    const line = (id: string, lead: string, title: string, kind = "message") =>
      s.store.putTimeline({ id, at: `2026-10-21T0${id.slice(-1)}:00:00Z`, kind, title, detail: "Can you come Tuesday?", actor: { kind: "integration", id: "contact-centre" }, records: [{ type: "lead", id: lead }], eventId: null, audience: "related" } as never);
    await line("tl_1", "ld_1", "SMS received");
    await line("tl_2", "ld_1", "Project updated", "record");
    await line("tl_3", "ld_2", "SMS received");
    const r = await app.request("/v1/ai/my/conversations", { headers: H("inst") });
    expect(r.status).toBe(200);
    const body = (await r.json()) as { data: { id: string; who: string; lead: { id: string } }[] };
    expect(body.data.map((x) => x.id)).toEqual(["tl_1"]);
    expect(body.data[0]).toMatchObject({ who: "Priya", lead: { id: "ld_1" } });
    expect((await app.request("/v1/ai/my/conversations", { headers: H("cust") })).status).toBe(403);
  });
});
