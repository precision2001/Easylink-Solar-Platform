import { describe, expect, it } from "vitest";
import { docsSummary, filterInstallers, movedText, needsAttention, trainingText, type DocCheck, type InstallerAccount } from "./installer-accounts";

const doc = (status: DocCheck["status"]): DocCheck => ({ kind: "k", label: "L", status, dueAt: null });
const make = (o: Partial<InstallerAccount>): InstallerAccount => ({
  id: "1", name: "Tom Reilly", businessName: "Coastwise Solar", worksFor: null, email: "tom@example.com", phone: "0491 570 156", address: null, createdAt: "", lastActiveAt: null,
  plan: null, openLeads: 0, serviceAreas: ["Wollongong"], status: "ACTIVE", reason: null, blockOffers: true, docs: [doc("valid")], stops: [], ...o,
});

describe("installer list", () => {
  it("finds by business, area and phone in any spacing", () => {
    const l = [make({}), make({ id: "2", name: "Ann", businessName: null, email: "a@x.com", phone: null, serviceAreas: [] })];
    for (const q of ["coastwise", "wollon", "0491570156", "TOM"]) expect(filterInstallers(l, q, "all").map((i) => i.id)).toEqual(["1"]);
    expect(filterInstallers(l, "zz", "all")).toEqual([]);
  });
  it("flags waiting, suspended and document problems, but not a team member's documents", () => {
    expect(needsAttention(make({}))).toBe(false);
    expect(needsAttention(make({ status: "WAITING" }))).toBe(true);
    expect(needsAttention(make({ docs: [doc("missing")] }))).toBe(true);
    expect(needsAttention(make({ docs: [doc("missing")], worksFor: "Coastwise" }))).toBe(false);
    expect(needsAttention(make({ status: "CLOSED", docs: [doc("missing")] }))).toBe(false);
  });
  it("shows the worst document first", () => {
    expect(docsSummary([doc("missing"), doc("expired")])).toEqual({ label: "1 expired", tone: "bad" });
    expect(docsSummary([doc("valid"), doc("expiring")]).tone).toBe("warn");
  });
  it("says what moved when someone leaves a team", () => {
    expect(movedText({ jobs: 1, bookings: 2 }, "the owner")).toBe(" 1 job and 2 bookings moved to the owner.");
    expect(movedText({ jobs: 0, bookings: 1 }, "you")).toBe(" 1 booking moved to you.");
    expect(movedText({ jobs: 0, bookings: 0 }, "you")).toBe("");
    expect(movedText(null, "you")).toBe("");
  });
  it("reports training", () => {
    expect([0, 2, 7].map((done) => trainingText({ done, of: 7 }))).toEqual(["Training: not started", "Training: 2 of 7 lessons", "Training: finished"]);
  });
});
