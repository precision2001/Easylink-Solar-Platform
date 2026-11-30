import { readFile } from "node:fs/promises";
import path from "node:path";
import { Document } from "@langchain/core/documents";
import { buildServicesKnowledgeDocuments } from "./servicesKnowledge";

const FAQ_MD = path.join(process.cwd(), "data", "easylink-ai-faq-knowledge.md");

let cachedDocs: Document[] | null = null;

const STOP = new Set([
  "the", "and", "for", "are", "you", "your", "can", "what", "how", "does", "with", "is", "do", "of", "to", "an",
  "in", "on", "my", "it", "me", "we", "our", "easylink", "solar", "offer", "have", "get", "any", "there", "about",
]);

/** Everyday words visitors use, mapped to the words the FAQ uses. */
const SYNONYMS: Record<string, string[]> = {
  phone: ["contact"], call: ["contact"], email: ["contact"], number: ["contact"],
  price: ["pricing", "cost"], cost: ["price", "pricing"], cheap: ["price"],
  clean: ["maintenance"], drone: ["maintenance"], rebate: ["incentive"], cancel: ["cooling"],
  pay: ["payment"], afterpay: ["payment"], zip: ["payment"], loan: ["finance"],
  where: ["location", "based"], office: ["location", "based"],
};

function stem(w: string): string {
  if (w.length > 4 && w.endsWith("ies")) return `${w.slice(0, -3)}y`;
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith("ed")) return w.slice(0, -2);
  if (w.length > 4 && w.endsWith("es")) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map(stem);
}

/** Each matched word counts once per chunk; a match in the chunk's heading or question counts triple. */
function scoreDocuments(query: string, docs: Document[]): number[] {
  const base = [...new Set(tokenize(query))];
  if (base.length === 0) return docs.map(() => 0);
  const terms = [...new Set([...base, ...base.flatMap((t) => (SYNONYMS[t] ?? []).map(stem))])];
  return docs.map((doc) => {
    const lines = doc.pageContent.split("\n");
    const headLines = lines.slice(0, 2).join(" ");
    const head = new Set(tokenize(headLines));
    const body = new Set(tokenize(doc.pageContent));
    let score = 0;
    for (const term of terms) score += (head.has(term) ? 3 : 0) + (body.has(term) ? 1 : 0);
    return score;
  });
}

/**
 * Splits the December 2026 FAQ (`data/easylink-ai-faq-knowledge.md`, the same file as the project doc
 * `claude/easylink-ai-faq-knowledge.md`) into one chunk per question, each tagged with its section.
 * The "How the AI must use this knowledge" rules and "What's new" summary become their own chunks.
 */
async function loadFaqDocuments(): Promise<Document[]> {
  const raw = await readFile(FAQ_MD, "utf8");
  if (!raw.trim().length) throw new Error("FAQ knowledge file is empty.");
  const docs: Document[] = [];
  let section = "";
  let heading = "";
  let body: string[] = [];
  const flush = () => {
    const text = body.join("\n").trim();
    if (heading && text) {
      docs.push(
        new Document({
          pageContent: section && section !== heading ? `${section}\n${heading}\n${text}` : `${heading}\n${text}`,
          metadata: { source: "easylink-ai-faq-knowledge.md", section },
        }),
      );
    }
    body = [];
  };
  for (const line of raw.split(/\r?\n/)) {
    if (line.startsWith("## ")) {
      flush();
      section = line.slice(3).trim();
      heading = section;
    } else if (line.startsWith("### ")) {
      flush();
      heading = `Q: ${line.slice(4).trim()}`;
    } else if (!line.startsWith("# ")) {
      body.push(line);
    }
  }
  flush();
  return docs;
}

/**
 * Loads the solar FAQ (one chunk per question) plus `/services` page knowledge, cached as {@link Document} chunks.
 */
export async function getFaqDocuments(): Promise<Document[]> {
  if (cachedDocs) return cachedDocs;
  const [faqDocs, servicesDocs] = await Promise.all([
    loadFaqDocuments(),
    Promise.resolve(buildServicesKnowledgeDocuments()),
  ]);
  cachedDocs = [...faqDocs, ...servicesDocs];
  return cachedDocs;
}

/**
 * Retrieves the most relevant FAQ chunks for the user query (keyword overlap; no embedding API required).
 */
export async function retrieveFaqContext(
  query: string,
  options?: { maxChunks?: number; maxChars?: number },
): Promise<string> {
  const maxChunks = options?.maxChunks ?? 10;
  const maxChars = options?.maxChars ?? 14_000;

  const docs = await getFaqDocuments();
  const scores = scoreDocuments(query, docs);
  const hasSignal = scores.some((s) => s > 0);

  const ranked = hasSignal
    ? docs
        .map((doc, i) => ({ doc, score: scores[i] }))
        .sort((a, b) => b.score - a.score)
    : docs.map((doc) => ({ doc, score: 0 }));

  const picked: Document[] = [];
  let chars = 0;
  for (const item of ranked) {
    if (picked.length >= maxChunks) break;
    const nextLen = item.doc.pageContent.length;
    if (chars + nextLen > maxChars && picked.length > 0) break;
    picked.push(item.doc);
    chars += nextLen;
  }

  if (picked.length === 0 && docs[0]) {
    picked.push(docs[0]);
  }

  return picked
    .map((d, idx) => `### Excerpt ${idx + 1}\n${d.pageContent}`)
    .join("\n\n");
}
