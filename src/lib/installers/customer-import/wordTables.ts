/**
 * Reads the tables in a Word (.docx) file as rows of cell text, so a customer
 * list kept as a Word table can go through the same import as a spreadsheet.
 *
 * A .docx is a zip; the text is in word/document.xml. The zip is read through
 * its central directory and inflated with the platform's DecompressionStream
 * (browsers and Node 18+), so no extra package is needed. Tables are read with
 * a small pattern reader rather than a DOM so it runs in tests too.
 */

const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;

async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** The bytes of one file inside a zip, or null when it isn't there. */
export async function readZipEntry(buffer: ArrayBuffer, name: string): Promise<Uint8Array | null> {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i -= 1) {
    if (view.getUint32(i, true) === EOCD) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return null;
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  for (let n = 0; n < count && p + 46 <= bytes.length; n += 1) {
    if (view.getUint32(p, true) !== CENTRAL) return null;
    const method = view.getUint16(p + 10, true);
    const size = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const local = view.getUint32(p + 42, true);
    const entry = decoder.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    if (entry === name) {
      if (view.getUint32(local, true) !== LOCAL) return null;
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const data = bytes.subarray(start, start + size);
      if (method === 0) return data;
      if (method === 8) return inflateRaw(data);
      return null;
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  return null;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decodeXml = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) =>
    e[0] === "#" ? String.fromCodePoint(e[1]?.toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENTITIES[e.toLowerCase()] ?? _,
  );

/** One cell's text: its paragraphs joined by a space, tabs and breaks as spaces. */
function cellText(xml: string): string {
  const paragraphs = xml.split(/<\/w:p>/).map((para) =>
    [...para.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:(tab|br)\b[^>]*\/>/g)].map((m) => (m[2] ? " " : decodeXml(m[1] ?? ""))).join(""),
  );
  return paragraphs.map((t) => t.trim()).filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
}

/** Every top-level table in document.xml, as rows of cell text. */
export function tablesFromDocumentXml(xml: string): string[][][] {
  const tables: string[][][] = [];
  // Top-level tables only: a table nested in a cell is read as that cell's text.
  let depth = 0;
  let start = -1;
  const re = /<w:tbl>|<w:tbl\s[^>]*>|<\/w:tbl>/g;
  for (let m = re.exec(xml); m; m = re.exec(xml)) {
    if (m[0] === "</w:tbl>") {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        const body = xml.slice(start, m.index);
        const rows = body.split(/<\/w:tr>/).filter((r) => /<w:tc\b/.test(r)).map((r) => r.split(/<\/w:tc>/).filter((c) => /<w:tc\b/.test(c)).map(cellText));
        if (rows.length) tables.push(rows);
        start = -1;
      }
    } else {
      if (depth === 0) start = m.index;
      depth += 1;
    }
  }
  return tables;
}

/** The tables in a .docx file, or null when it can't be read as one. */
export async function readWordTables(buffer: ArrayBuffer): Promise<string[][][] | null> {
  const doc = await readZipEntry(buffer, "word/document.xml").catch(() => null);
  if (!doc) return null;
  return tablesFromDocumentXml(new TextDecoder().decode(doc));
}
