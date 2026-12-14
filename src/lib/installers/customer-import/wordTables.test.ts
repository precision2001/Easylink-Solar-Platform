import { describe, expect, it } from "vitest";
import { tablesFromDocumentXml } from "./wordTables";

const cell = (t: string) => `<w:tc><w:p><w:r><w:t>${t}</w:t></w:r></w:p></w:tc>`;

describe("tablesFromDocumentXml", () => {
  it("reads each top-level table as rows of cell text", () => {
    const xml = `<w:body><w:p><w:r><w:t>Intro</w:t></w:r></w:p><w:tbl><w:tr>${cell("Full-name")}${cell("Email")}</w:tr><w:tr>${cell("Sam Lee &amp; Co")}${cell("sam@example.test")}</w:tr></w:tbl></w:body>`;
    expect(tablesFromDocumentXml(xml)).toEqual([[["Full-name", "Email"], ["Sam Lee & Co", "sam@example.test"]]]);
  });

  it("joins a cell's paragraphs and keeps a nested table as that cell's text", () => {
    const xml = `<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Ann</w:t></w:r></w:p><w:p><w:r><w:t>Smith</w:t></w:r></w:p></w:tc><w:tc><w:tbl><w:tr>${cell("nested")}</w:tr></w:tbl></w:tc></w:tr></w:tbl>`;
    expect(tablesFromDocumentXml(xml)).toEqual([[["Ann Smith", "nested"]]]);
  });

  it("finds no tables in a document without one", () => {
    expect(tablesFromDocumentXml("<w:body><w:p/></w:body>")).toEqual([]);
  });
});
