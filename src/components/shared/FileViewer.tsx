"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { OPEN_EVENT, isViewerLink, kindOf, nameOf, type FileKind, type ViewerFile } from "@/lib/files/viewer";

/**
 * One viewer for every file on the website and in every portal: documents,
 * images and videos open here when clicked. Mounted once in the root layout.
 *
 * Our own private files are fetched with the person's session and shown from a
 * local copy (the server sends them with a sandboxing header that would stop the
 * browser's PDF viewer in a frame). Files on other sites are shown directly.
 */
type Loaded = { src: string; text?: string; error?: string; local: boolean };

const KIND_LABEL: Record<FileKind, string> = { image: "Image", pdf: "PDF", video: "Video", audio: "Audio", text: "Text", office: "Document", other: "File" };
const CHIP: Record<FileKind, string> = { image: "#7fd4ff", pdf: "#ffd37a", video: "#f08cff", audio: "#f08cff", text: "#e7ecf6", office: "#9ff0c6", other: "#e7ecf6" };

function Icon({ d, label }: { d: string; label?: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden={label ? undefined : true} role={label ? "img" : undefined} aria-label={label}>
      <path d={d} />
    </svg>
  );
}

export function FileViewerLayer() {
  const [files, setFiles] = useState<ViewerFile[]>([]);
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [zoom, setZoom] = useState(1);
  const [turn, setTurn] = useState(0);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const lastFocus = useRef<Element | null>(null);
  const open = files.length > 0;
  const cur = files[index] ?? null;
  const kind = cur ? kindOf(cur) : "other";

  const show = useCallback((list: ViewerFile[], i: number) => {
    lastFocus.current = document.activeElement;
    setFiles(list);
    setIndex(Math.max(0, Math.min(i, list.length - 1)));
  }, []);
  const close = useCallback(() => {
    setFiles([]);
    setLoaded(null);
    const el = lastFocus.current as HTMLElement | null;
    el?.focus?.();
  }, []);
  const move = useCallback((d: number) => setIndex((i) => (files.length ? (i + d + files.length) % files.length : 0)), [files.length]);

  // Programmatic opens.
  useEffect(() => {
    const onOpen = (e: Event) => {
      const d = (e as CustomEvent<{ files: ViewerFile[]; index: number }>).detail;
      if (d?.files?.length) show(d.files, d.index ?? 0);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, [show]);

  // Clicks on file links anywhere on the page.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.hasAttribute("download") || a.closest("[data-no-viewer]")) return;
      const href = a.getAttribute("href") ?? "";
      if (!isViewerLink(href, window.location.origin)) return;
      e.preventDefault();
      const scope = a.closest("[data-file-group]") ?? document;
      const links = Array.from(scope.querySelectorAll("a[href]")) as HTMLAnchorElement[];
      const seen = new Set<string>();
      const list: ViewerFile[] = [];
      let at = 0;
      for (const l of links) {
        const h = l.getAttribute("href") ?? "";
        if (l.hasAttribute("download") || l.closest("[data-no-viewer]") || !isViewerLink(h, window.location.origin)) continue;
        const abs = new URL(h, window.location.origin).toString();
        if (seen.has(abs)) {
          if (l === a) at = list.findIndex((f) => f.url === abs);
          continue;
        }
        seen.add(abs);
        if (l === a) at = list.length;
        const name = l.getAttribute("data-file-name") || (l.textContent ?? "").trim().slice(0, 120) || null;
        list.push({ url: abs, name: name && /\.[a-z0-9]{2,5}$/i.test(name) ? name : null, mimeType: l.getAttribute("data-file-type") });
      }
      show(list.length ? list : [{ url: new URL(href, window.location.origin).toString() }], at);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [show]);

  // Keyboard.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") move(1);
      else if (e.key === "ArrowLeft") move(-1);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    setTimeout(() => closeRef.current?.focus(), 0);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, close, move]);

  // Load the current file.
  useEffect(() => {
    setZoom(1);
    setTurn(0);
    if (!cur) return;
    let alive = true;
    let objectUrl: string | null = null;
    const sameOrigin = (() => {
      try {
        return new URL(cur.url, window.location.origin).origin === window.location.origin;
      } catch {
        return false;
      }
    })();
    const k = kindOf(cur);
    if (!sameOrigin || k === "office" || k === "other") {
      setLoaded({ src: cur.url, local: false });
      return;
    }
    setLoaded(null);
    fetch(cur.url, { credentials: "include" })
      .then(async (res) => {
        if (!res.ok) throw new Error(res.status === 404 ? "This file isn't available to you, or it has been removed." : "The file couldn't be opened.");
        const blob = await res.blob();
        if (!alive) return;
        if (k === "text") {
          setLoaded({ src: cur.url, text: (await blob.text()).slice(0, 200_000), local: true });
          return;
        }
        const typed = k === "pdf" && blob.type !== "application/pdf" ? new Blob([blob], { type: "application/pdf" }) : blob;
        objectUrl = URL.createObjectURL(typed);
        setLoaded({ src: objectUrl, local: true });
      })
      .catch((e: unknown) => alive && setLoaded({ src: cur.url, error: e instanceof Error ? e.message : "The file couldn't be opened.", local: false }));
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [cur]);

  const title = cur ? nameOf(cur) : "";
  const body = useMemo(() => {
    if (!cur) return null;
    if (!loaded) return <p className="text-[14px] text-[#9fb0e3]">Opening…</p>;
    if (loaded.error)
      return (
        <div className="max-w-[420px] rounded-[12px] bg-[#101b3a] p-6 text-center text-[14px] text-[#dfe6fa]">
          <p className="m-0">{loaded.error}</p>
        </div>
      );
    if (kind === "image")
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={loaded.src} alt={title} className="max-h-full max-w-full object-contain transition-transform" style={{ transform: `scale(${zoom}) rotate(${turn}deg)` }} />
      );
    if (kind === "pdf") return <iframe title={title} src={loaded.src} className="h-full w-full rounded-[6px] border-0 bg-white" />;
    if (kind === "video")
      return (
        <video src={loaded.src} controls playsInline className="max-h-full max-w-full rounded-[8px] bg-black" style={{ transform: `rotate(${turn}deg)` }}>
          <track kind="captions" />
        </video>
      );
    if (kind === "audio") return <audio src={loaded.src} controls className="w-full max-w-[520px]" />;
    if (kind === "text") return <pre className="m-0 h-full w-full overflow-auto whitespace-pre-wrap rounded-[6px] bg-white p-5 text-[13px] text-[#0F172A]">{loaded.text}</pre>;
    return (
      <div className="flex max-w-[440px] flex-col items-center gap-3 rounded-[14px] bg-[#101b3a] p-7 text-center text-[#dfe6fa]">
        <span className="rounded-[8px] px-3 py-1.5 text-[13px] font-bold text-[#0b1f4b]" style={{ background: CHIP[kind] }}>{(title.split(".").pop() ?? "FILE").toUpperCase()}</span>
        <p className="m-0 text-[15px] font-semibold">{title}</p>
        <p className="m-0 text-[13.5px] text-[#9fb0e3]">
          {kind === "office" ? "Word, Excel and PowerPoint files can't be shown in the browser yet. Download it, or open it in a new tab." : "This kind of file can't be shown in the browser. Download it to open it."}
        </p>
        <a href={cur.url} download={title} data-no-viewer className="mt-1 rounded-[10px] bg-[#ffd37a] px-5 py-2.5 text-[14px] font-bold text-[#1b1300] no-underline">Download</a>
      </div>
    );
  }, [cur, loaded, kind, title, zoom, turn]);

  if (!open || !cur) return null;
  const btn = "inline-flex h-10 w-10 items-center justify-center rounded-[10px] border-0 bg-[#16234d] text-[#e8ecf7] hover:bg-[#24356a] disabled:opacity-40";
  return (
    <div className="fixed inset-0 z-[2147483000] flex bg-[rgba(5,11,34,0.78)] p-0 md:p-7" onMouseDown={(e) => e.target === e.currentTarget && close()} data-no-viewer>
      <div role="dialog" aria-modal="true" aria-label={`File viewer: ${title}`} className="flex min-h-0 w-full overflow-hidden bg-[#0b1636] text-[#e8ecf7] md:rounded-[16px]">
        {files.length > 1 && (
          <nav aria-label="Files" className="hidden w-[250px] shrink-0 flex-col gap-1.5 overflow-y-auto bg-[#081030] px-3 py-4 md:flex">
            <div className="px-2 pb-1.5 text-[12px] font-bold text-[#9fb0e3]">FILES · {files.length}</div>
            {files.map((f, i) => {
              const k = kindOf(f);
              return (
                <button key={`${f.url}-${i}`} type="button" onClick={() => setIndex(i)} aria-current={i === index ? "true" : undefined}
                  className={`flex min-h-[48px] w-full items-center gap-2.5 rounded-[10px] border-0 p-2.5 text-left text-[#e8ecf7] ${i === index ? "bg-[#1f2f63]" : "bg-transparent hover:bg-[#1a2b5c]"}`}>
                  <span className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[8px] text-[10.5px] font-bold text-[#0b1f4b]" style={{ background: CHIP[k] }}>
                    {(nameOf(f).split(".").pop() ?? "").slice(0, 4).toUpperCase() || KIND_LABEL[k].slice(0, 3)}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-[13.5px] font-semibold">{nameOf(f)}</span>
                    <span className="text-[12px] text-[#9fb0e3]">{f.detail || KIND_LABEL[k]}</span>
                  </span>
                </button>
              );
            })}
            <div className="mt-auto px-2 pt-2 text-[12px] leading-snug text-[#8f9cc7]">Arrow keys move between files. Esc closes.</div>
          </nav>
        )}
        <section className="flex min-w-0 flex-1 flex-col">
          <header className="flex flex-wrap items-center gap-2 border-b border-[#1d2a55] px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-bold">{title}</div>
              <div className="text-[12px] text-[#9fb0e3]">{KIND_LABEL[kind]}{files.length > 1 ? ` · ${index + 1} of ${files.length}` : ""}</div>
            </div>
            {files.length > 1 && (
              <>
                <button type="button" className={btn} aria-label="Previous file" onClick={() => move(-1)}><Icon d="M15 5l-7 7 7 7" /></button>
                <button type="button" className={btn} aria-label="Next file" onClick={() => move(1)}><Icon d="M9 5l7 7-7 7" /></button>
              </>
            )}
            {kind === "image" && (
              <>
                <button type="button" className={btn} aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}><Icon d="M5 12h14" /></button>
                <button type="button" className={btn} aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(4, z + 0.25))}><Icon d="M12 5v14M5 12h14" /></button>
              </>
            )}
            {(kind === "image" || kind === "video") && (
              <button type="button" className={btn} aria-label="Rotate" onClick={() => setTurn((t) => (t + 90) % 360)}><Icon d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4" /></button>
            )}
            <a className={btn} href={loaded?.local ? loaded.src : cur.url} target="_blank" rel="noopener noreferrer" aria-label="Open in a new tab" data-no-viewer><Icon d="M14 3h7v7M21 3l-9 9M19 14v6H4V5h6" /></a>
            <a className={btn} href={loaded?.local ? loaded.src : cur.url} download={title} aria-label="Download" data-no-viewer><Icon d="M12 4v11M7 10l5 5 5-5M4 20h16" /></a>
            <button ref={closeRef} type="button" className={`${btn} bg-[#2a3a70]`} aria-label="Close viewer" onClick={close}><Icon d="M6 6l12 12M18 6L6 18" /></button>
          </header>
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[#050b22] p-3 md:p-5">{body}</div>
        </section>
      </div>
    </div>
  );
}
