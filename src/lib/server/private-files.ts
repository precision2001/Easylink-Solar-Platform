import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Customer documents and chat uploads are kept outside the website's public
 * folder, so nobody can open one just by having its link. They are served by
 * /api/files/…, which checks who is signed in first.
 *
 * The folder sits next to the website's install folder, so deploys never
 * touch it. PRIVATE_UPLOADS_DIR overrides it.
 */
export const PRIVATE_ROOT = process.env.PRIVATE_UPLOADS_DIR?.trim() || path.resolve(process.cwd(), "..", "private-uploads");
/** Where files were saved before this change (still read, never written). */
const LEGACY_ROOT = path.join(process.cwd(), "public", "uploads");

export type PrivateKind = "customer-documents" | "chat" | "business-documents";
export const PRIVATE_KINDS: PrivateKind[] = ["customer-documents", "chat", "business-documents"];

const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,200}$/;

/** Each part of a stored path: no "..", no slashes, no odd characters. */
export function safeParts(parts: string[]): string[] | null {
  if (!parts.length || parts.length > 3) return null;
  return parts.every((p) => SAFE_SEGMENT.test(p) && !p.includes("..")) ? parts : null;
}

export async function savePrivateFile(kind: PrivateKind, parts: string[], buf: Buffer): Promise<string> {
  const ok = safeParts(parts);
  if (!ok) throw new Error("Bad file path");
  const dir = path.join(PRIVATE_ROOT, kind, ...ok.slice(0, -1));
  await mkdir(dir, { recursive: true, mode: 0o750 });
  await writeFile(path.join(dir, ok[ok.length - 1]!), buf, { mode: 0o640 });
  return `/api/files/${kind}/${ok.join("/")}`;
}

/** The file on disk for kind + parts: the private folder first, then the old public one. */
export async function findPrivateFile(kind: PrivateKind, parts: string[]): Promise<string | null> {
  const ok = safeParts(parts);
  if (!ok) return null;
  for (const root of [PRIVATE_ROOT, LEGACY_ROOT]) {
    const p = path.join(root, kind, ...ok);
    if (!p.startsWith(path.join(root, kind) + path.sep)) continue;
    try {
      if ((await stat(p)).isFile()) return p;
    } catch {
      /* not here */
    }
  }
  return null;
}

export const readPrivateFile = (p: string) => readFile(p);

/** "/api/files/chat/x.png" or the old "/uploads/chat/x.png" → { kind, parts }. */
export function parseFileUrl(url: string): { kind: PrivateKind; parts: string[] } | null {
  const m = /^\/(?:api\/files|uploads)\/(customer-documents|chat|business-documents)\/(.+)$/.exec(url.split("?")[0] ?? "");
  if (!m) return null;
  const parts = safeParts(m[2]!.split("/"));
  return parts ? { kind: m[1] as PrivateKind, parts } : null;
}

/** Both ways a stored file's link may be written: the new one and the old public one. */
export const fileUrls = (kind: PrivateKind, parts: string[]) => [`/api/files/${kind}/${parts.join("/")}`, `/uploads/${kind}/${parts.join("/")}`];

const TYPES: Record<string, string> = {
  ".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
  ".webp": "image/webp", ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8", ".zip": "application/zip",
  ".doc": "application/msword", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel", ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime", ".m4v": "video/mp4",
};
export const contentTypeFor = (name: string) => TYPES[path.extname(name).toLowerCase()] ?? "application/octet-stream";
/** Shown in the browser: photos (not SVG), PDFs and videos. Everything else downloads. */
export const showsInline = (name: string) => [".pdf", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".mp4", ".webm", ".mov", ".m4v"].includes(path.extname(name).toLowerCase());
