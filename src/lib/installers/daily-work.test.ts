import { describe, expect, it } from "vitest";
import { asRecordTab, daysQuiet, dialable, groupWork, recordHref, splitName, WORK_LISTS } from "./daily-work";
import { DOC_TYPES, documentFileName, documentKeyOf, shortFileName, SLOT_TO_DOC, docType, sortDocuments } from "./site-documents";

const lead = (id: string, stage: string | null, updatedAt: string, status = "NEW") => ({ id, stage, status, updatedAt, createdAt: updatedAt });

describe("daily work", () => {
  it("puts each lead in one list, longest left first, and leaves out lost ones", () => {
    const g = groupWork([
      lead("a", "NEW_LEAD", "2026-12-20T00:00:00Z"),
      lead("b", "NEW_LEAD", "2026-12-01T00:00:00Z"),
      lead("c", null, "2026-12-10T00:00:00Z"),
      lead("d", "INSTALLING", "2026-12-10T00:00:00Z"),
      lead("e", "NEW_LEAD", "2026-11-01T00:00:00Z", "LOST"),
      lead("f", "PAYMENT_COMPLETED", "2026-11-01T00:00:00Z"),
    ]);
    expect(g.NEW_LEAD!.map((l) => l.id)).toEqual(["b", "c", "a"]);
    expect(g.INSTALLING!.map((l) => l.id)).toEqual(["d"]);
    expect(Object.values(g).flat()).toHaveLength(4);
  });
  it("counts whole quiet days and never goes negative", () => {
    const l = lead("a", null, "2026-12-20T00:00:00Z");
    expect(daysQuiet(l, Date.parse("2026-12-23T12:00:00Z"))).toBe(3);
    expect(daysQuiet(l, Date.parse("2026-12-19T00:00:00Z"))).toBe(0);
  });
  it("links to a tab, and ignores tabs that don't exist", () => {
    expect(recordHref("x")).toBe("/installers/dashboard/customers/record/x");
    expect(recordHref("x", "documents")).toBe("/installers/dashboard/customers/record/x?tab=documents");
    expect(asRecordTab("nope")).toBe("activity");
    for (const w of WORK_LISTS) expect(asRecordTab(w.tab)).toBe(w.tab);
  });
  it("only offers to dial real numbers", () => {
    expect(dialable("0491 570 006")).toBe("0491570006");
    expect(dialable("+61 491 570 006")).toBe("+61491570006");
    expect(dialable("ask Karen")).toBeNull();
    expect(dialable(null)).toBeNull();
  });
  it("splits names on the last word", () => {
    expect(splitName(" Mary Anne  Smith ")).toEqual({ firstName: "Mary Anne", lastName: "Smith" });
    expect(splitName("Cher")).toEqual({ firstName: "Cher", lastName: "" });
  });
});

describe("site documents", () => {
  it("files every type under its own name and reads it back", () => {
    for (const t of DOC_TYPES) {
      const stored = documentFileName(t.key, "IMG_0142.jpg");
      expect(documentKeyOf({ fileName: stored })).toBe(t.key);
      expect(shortFileName(stored)).toBe("IMG_0142.jpg");
      expect(documentFileName(t.key, stored)).toBe(stored);
      // The server swaps other characters for "_", which would lose the type.
      expect(stored.replace(/[^\w.\-()\s]/g, "_")).toBe(stored);
    }
  });
  it("keeps the extension on very long names", () => {
    const n = documentFileName("coc", "x".repeat(300) + ".pdf");
    expect(n.length).toBe(200);
    expect(n.endsWith(".pdf")).toBe(true);
  });
  it("uses the AI's label only when the file name doesn't say", () => {
    expect(documentKeyOf({ fileName: "scan.pdf", aiLabels: [{ label: "CCEW", confidence: 0.9 }] })).toBe("coc");
    expect(documentKeyOf({ fileName: "Meter photo - a.jpg", aiLabels: [{ label: "contract" }] })).toBe("meter_photo");
    expect(documentKeyOf({ fileName: "scan.pdf", aiLabels: null })).toBeNull();
  });
  it("keeps another job's files out of this one", () => {
    const s = sortDocuments(
      [
        { fileName: "Meter photo - a.jpg", leadId: "one" },
        { fileName: "Meter photo - b.jpg", leadId: "two" },
        { fileName: "letter.pdf", leadId: null },
      ],
      "one",
    );
    expect(s.byType.meter_photo).toHaveLength(1);
    expect(s.other).toHaveLength(1);
    expect(s.total).toBe(2);
  });
  it("knows where every on-site photo goes", () => {
    for (const k of Object.values(SLOT_TO_DOC)) expect(docType(k)).not.toBeNull();
  });
});
