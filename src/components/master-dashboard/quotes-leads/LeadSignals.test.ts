import { describe, expect, it } from "vitest";
import { groupSignals, signalWhen, sparklinePoints } from "./LeadSignals";

describe("groupSignals", () => {
  it("buckets a timeline and drops empty groups", () => {
    const groups = groupSignals([
      { kind: "quote" as const, id: "q" },
      { kind: "email" as const, id: "e" },
      { kind: "task" as const, id: "t" },
    ]);
    expect(groups.map((g) => g.label)).toEqual(["Quotes", "Contact", "Tasks"]);
    expect(groups[0]!.items.map((s) => s.id)).toEqual(["q"]);
  });
});

describe("sparklinePoints", () => {
  it("needs two scores and rises to the right when the score rises", () => {
    expect(sparklinePoints([40])).toBe("");
    const pts = sparklinePoints([20, 80]).split(" ");
    expect(pts).toHaveLength(2);
    const y1 = Number(pts[0]!.split(",")[1]);
    const y2 = Number(pts[1]!.split(",")[1]);
    expect(y2).toBeLessThan(y1);
  });
});

describe("signalWhen", () => {
  it("counts elapsed days, so a late evening is not a calendar day ahead of the sent chip", () => {
    // Monday 15 Dec 2026 8:00am Sydney (AEDT, UTC+11). The event is the previous
    // Tuesday 10:00pm Sydney: 7 Sydney calendar days earlier, 6.4 elapsed days.
    const now = new Date("2026-12-14T21:00:00Z");
    const at = new Date("2026-12-08T11:00:00Z");
    expect(signalWhen(at.toISOString(), now)).toBe("6 days ago");
  });

  it("still says Today, with the time, and Yesterday", () => {
    const now = new Date("2026-12-14T21:00:00Z"); // 8:00am Sydney, 15 Dec
    const morning = new Date("2026-12-14T22:30:00Z"); // 9:30am the same Sydney day
    expect(signalWhen(morning.toISOString(), now)).toMatch(/^Today /);
    const yesterdayEvening = new Date("2026-12-14T08:00:00Z"); // 7:00pm Sydney, 14 Dec
    expect(signalWhen(yesterdayEvening.toISOString(), now)).toBe("Yesterday");
  });

  it("uses the date once the event is two weeks old", () => {
    const now = new Date("2026-12-14T21:00:00Z");
    const old = new Date("2026-11-20T00:00:00Z");
    expect(signalWhen(old.toISOString(), now)).toMatch(/\d/);
    expect(signalWhen(old.toISOString(), now)).not.toMatch(/days ago/);
  });
});
