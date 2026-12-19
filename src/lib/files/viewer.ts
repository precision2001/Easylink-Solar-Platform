/**
 * The shared file viewer: every document, image and video opens in it when
 * clicked, on the website and in every portal (FileViewerLayer in the root layout).
 *
 * Open it from code with openFileViewer(); links to private files
 * (/api/files/…, /uploads/…) and to files with a known extension open in it by
 * themselves. Add data-no-viewer to a link to keep the old behaviour.
 */
export type ViewerFile = { url: string; name?: string | null; mimeType?: string | null; detail?: string | null };
export type FileKind = "image" | "pdf" | "video" | "audio" | "text" | "office" | "other";

export const OPEN_EVENT = "easylink:open-files";

const EXT: Record<string, FileKind> = {
  png: "image", jpg: "image", jpeg: "image", gif: "image", webp: "image", heic: "image", heif: "image", avif: "image", bmp: "image",
  pdf: "pdf",
  mp4: "video", webm: "video", mov: "video", m4v: "video", ogv: "video",
  mp3: "audio", wav: "audio", m4a: "audio", ogg: "audio",
  txt: "text", csv: "text",
  doc: "office", docx: "office", xls: "office", xlsx: "office", ppt: "office", pptx: "office",
  zip: "other",
};

export function extOf(urlOrName: string): string {
  const clean = urlOrName.split(/[?#]/)[0] ?? "";
  const m = /\.([A-Za-z0-9]{1,5})$/.exec(clean);
  return m ? m[1]!.toLowerCase() : "";
}

export function kindOf(f: ViewerFile): FileKind {
  const mime = (f.mimeType ?? "").toLowerCase();
  if (mime.startsWith("image/")) return "image";
  if (mime === "application/pdf") return "pdf";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (mime.startsWith("text/")) return "text";
  return EXT[extOf(f.name || "")] ?? EXT[extOf(f.url)] ?? "other";
}

export function nameOf(f: ViewerFile): string {
  if (f.name?.trim()) return f.name.trim();
  const last = decodeURIComponent((f.url.split(/[?#]/)[0] ?? "").split("/").pop() ?? "");
  return last || "File";
}

/** A link the viewer should open instead of the browser: our private files, or a file by its extension. */
export function isViewerLink(href: string, origin: string): boolean {
  let u: URL;
  try {
    u = new URL(href, origin);
  } catch {
    return false;
  }
  if (!/^https?:$/.test(u.protocol)) return false;
  if (u.origin === origin && /^\/(api\/files|uploads)\//.test(u.pathname)) return true;
  const ext = extOf(u.pathname);
  return !!ext && ext in EXT;
}

export function openFileViewer(files: ViewerFile | ViewerFile[], index = 0) {
  if (typeof window === "undefined") return;
  const list = Array.isArray(files) ? files : [files];
  if (!list.length) return;
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { files: list, index } }));
}
