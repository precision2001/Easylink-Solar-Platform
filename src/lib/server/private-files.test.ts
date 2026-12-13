import { describe, expect, it } from "vitest";
import { fileUrls, parseFileUrl, safeParts, showsInline } from "./private-files";

describe("private files", () => {
  it("refuses paths that climb out of the folder", () => {
    expect(safeParts(["..", "x.pdf"])).toBeNull();
    expect(safeParts(["a/b"])).toBeNull();
    expect(safeParts(["cust-1", "x..pdf"])).toBeNull();
    expect(safeParts(["cust-1", "1f2e.pdf"])).toEqual(["cust-1", "1f2e.pdf"]);
  });
  it("reads both the new and the old link forms", () => {
    expect(parseFileUrl("/api/files/chat/a.png")).toEqual({ kind: "chat", parts: ["a.png"] });
    expect(parseFileUrl("/uploads/customer-documents/c1/a.pdf")).toEqual({ kind: "customer-documents", parts: ["c1", "a.pdf"] });
    expect(parseFileUrl("/uploads/other/a.pdf")).toBeNull();
    expect(fileUrls("chat", ["a.png"])).toEqual(["/api/files/chat/a.png", "/uploads/chat/a.png"]);
  });
  it("never shows an SVG inline", () => {
    expect(showsInline("x.svg")).toBe(false);
    expect(showsInline("x.pdf")).toBe(true);
  });
});
