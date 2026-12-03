import { describe, expect, it } from "vitest";
import { groupLeadQuotes, quoteChipLabel } from "./QuoteOptionsChip";
import type { Quote } from "@/lib/quotes";

describe("quoteChipLabel", () => {
  it("says how many options and the lowest total", () => {
    expect(quoteChipLabel({ count: 3, fromCents: 2490000 })).toBe("3 options · from $24,900");
  });
  it("shows one quote's total", () => {
    expect(quoteChipLabel({ count: 1, fromCents: 1999950 })).toBe("Quote · $20,000");
    expect(quoteChipLabel({ count: 1, fromCents: null })).toBe("1 quote");
  });
  it("with none open, shows the accepted total or how many there are", () => {
    expect(quoteChipLabel(null, { total: 2, acceptedCents: 1412600 })).toBe("Accepted · $14,126");
    expect(quoteChipLabel({ count: 0, fromCents: null }, { total: 3, acceptedCents: null })).toBe("3 quotes · none open");
  });
});

describe("groupLeadQuotes", () => {
  const q = (id: string, status: Quote["status"], batteryKwh: number | null, version = 1, createdAt = "2026-12-01T00:00:00Z") =>
    ({ id, status, batteryKwh, version, createdAt, validUntil: "2099-01-01T00:00:00Z" }) as unknown as Quote;
  it("puts open options first (smallest battery first), then accepted, then the rest newest first", () => {
    const g = groupLeadQuotes([
      q("a", "SENT", 20),
      q("b", "DRAFT", 10),
      q("c", "SUPERSEDED", 10, 1, "2026-11-01T00:00:00Z"),
      q("d", "DECLINED", 30, 1, "2026-11-20T00:00:00Z"),
      q("e", "ACCEPTED", 15),
    ]);
    expect(g.open.map((x) => x.id)).toEqual(["b", "a"]);
    expect(g.accepted.map((x) => x.id)).toEqual(["e"]);
    expect(g.earlier.map((x) => x.id)).toEqual(["d", "c"]);
  });
  it("treats a sent quote past its date as closed", () => {
    const old = { ...q("x", "SENT", 10), validUntil: "2020-01-01T00:00:00Z" } as Quote;
    expect(groupLeadQuotes([old]).earlier.map((x) => x.id)).toEqual(["x"]);
  });
});
