"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { SAMPLE_BUTTON_NOTE, SAMPLE_PAGE_NOTE, buttonHint, buttonKey, headingHint, pageHint, portalOf, termHint } from "@/lib/page-hints";

type Shown = { text: string; x: number; y: number; below: boolean; itemTop: number; path: string };
const WIDTH = 280;
const GAP = 10;
const AUTO = "data-hint-auto";
const AUTO_BUTTON = "data-hint-button";
const AUTO_TERM = "data-hint-term";
const AUTO_FIELD = "data-hint-field";
const SKIP_TERM = "nav, aside, button, a, h1, h2, h3, script, style, [data-no-hint], [role=button]";

const setHint = (el: Element, marker: string, id: string, text: string) => {
  if (el.getAttribute("data-hint") !== text) el.setAttribute("data-hint", text);
  el.setAttribute(marker, "");
  const own = el.getAttribute("aria-describedby");
  if (!own || own.startsWith("page-hint-")) el.setAttribute("aria-describedby", id);
};
const clearHint = (el: Element, marker: string) => {
  el.removeAttribute("data-hint");
  el.removeAttribute(marker);
  if (el.getAttribute("aria-describedby")?.startsWith("page-hint-")) el.removeAttribute("aria-describedby");
};

/** Areas a "Sample data" label covers: its section, or the whole page when it sits in the page header. */
function sampleAreas(): Element[] {
  const found = document.evaluate("//*[normalize-space(text())='Sample data']", document.body, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
  const areas: Element[] = [];
  for (let i = 0; i < found.snapshotLength; i++) {
    const label = found.snapshotItem(i) as HTMLElement;
    if (!label.offsetParent || label.closest("nav, aside")) continue;
    areas.push(label.closest("section") ?? label.closest("main") ?? document.body);
  }
  return areas;
}

/**
 * Tooltips for page titles, section headings and any element with `data-hint` in the three portals.
 * Headings get their text from src/lib/page-hints by the heading's words (the page title by the page's
 * address), so page files don't change. Mouse: shows after a short pause on hover. Keyboard: shows when an
 * element with `data-hint` gets focus. Phone or tablet: tap a heading with a dotted underline. Hides on
 * Escape, scroll, resize, moving away or tapping elsewhere. Screen readers get the text through
 * aria-describedby, from descriptions this layer renders itself.
 */
export function HintLayer() {
  const path = usePathname() ?? "";
  const portal = portalOf(path);
  const [shown, setShown] = useState<Shown | null>(null);
  const [descs, setDescs] = useState<Record<string, string>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const box = useRef<HTMLDivElement | null>(null);
  const current = useRef<Element | null>(null);
  const pathRef = useRef(path);
  useEffect(() => { pathRef.current = path; }, [path]);

  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    current.current = null;
    setShown(null);
  }, []);

  const place = useCallback((el: Element) => {
    const text = el.getAttribute("data-hint");
    if (!text) return;
    current.current = el;
    const r = el.getBoundingClientRect();
    const narrow = window.innerWidth < 640;
    const right = !narrow && r.right + GAP + WIDTH <= window.innerWidth - 8 && r.width < 420;
    setShown(right
      ? { text, x: r.right + GAP, y: r.top + r.height / 2, below: false, itemTop: r.top, path: pathRef.current }
      : { text, x: Math.max(8, Math.min(r.left, window.innerWidth - Math.min(WIDTH, window.innerWidth - 16) - 8)), y: r.bottom + 6, below: true, itemTop: r.top, path: pathRef.current });
  }, []);

  // Attach hints to headings by their words, again whenever the page changes.
  useEffect(() => {
    if (!portal) return;
    let raf = 0;
    const scan = () => {
      raf = 0;
      const found: Record<string, string> = {};
      const samples = sampleAreas();
      const inSample = (el: Element) => samples.some((a) => a.contains(el));
      const wholePageSample = samples.some((a) => a.tagName === "MAIN" || a === document.body);
      const heads = Array.from(document.querySelectorAll("h1, h2, h3"));
      const firstH1 = heads.find((h) => h.tagName === "H1" && !h.closest("nav, aside, [data-no-hint]"));
      heads.forEach((h, i) => {
        if (h.closest("nav, aside, [data-no-hint], [role=dialog] [data-no-hint]")) return;
        if (h.hasAttribute("data-hint") && !h.hasAttribute(AUTO)) return; // set by the page itself
        const words = (h as HTMLElement).innerText ?? h.textContent ?? "";
        const title = h === firstH1 ? pageHint(portal, path, words) : undefined;
        const text = title && wholePageSample ? `${title} ${SAMPLE_PAGE_NOTE}` : title || headingHint(portal, path, words);
        if (!text) {
          if (h.hasAttribute(AUTO)) { h.removeAttribute("data-hint"); h.removeAttribute(AUTO); h.removeAttribute("aria-describedby"); }
          return;
        }
        const id = `page-hint-${i}`;
        found[id] = text;
        if (h.getAttribute("data-hint") !== text) h.setAttribute("data-hint", text);
        h.setAttribute(AUTO, "");
        h.setAttribute("aria-describedby", id);
      });
      // Buttons: by their words, or their label when they only show an icon. Buttons that already explain
      // themselves (a title, or a hint set by the page) are left alone.
      Array.from(document.querySelectorAll("button, [role=button], input[type=submit]")).forEach((b, i) => {
        if (b.closest("nav, aside, [data-no-hint]")) return;
        if (b.hasAttribute("data-hint") && !b.hasAttribute(AUTO_BUTTON)) return;
        if (b.getAttribute("title")) return;
        const el = b as HTMLButtonElement;
        const words = el.tagName === "INPUT" ? (el as unknown as HTMLInputElement).value : el.innerText ?? "";
        const greyed = el.disabled === true || el.getAttribute("aria-disabled") === "true";
        const hint = buttonHint(portal, buttonKey(words, el.getAttribute("aria-label") ?? ""), greyed);
        const text = hint && inSample(el) && !greyed ? `${hint} ${SAMPLE_BUTTON_NOTE}` : hint;
        if (!text) {
          if (el.hasAttribute(AUTO_BUTTON)) { el.removeAttribute("data-hint"); el.removeAttribute(AUTO_BUTTON); if (el.getAttribute("aria-describedby")?.startsWith("page-hint-b")) el.removeAttribute("aria-describedby"); }
          return;
        }
        const id = `page-hint-b${i}`;
        found[id] = text;
        if (el.getAttribute("data-hint") !== text) el.setAttribute("data-hint", text);
        el.setAttribute(AUTO_BUTTON, "");
        const own = el.getAttribute("aria-describedby");
        if (!own || own.startsWith("page-hint-b")) el.setAttribute("aria-describedby", id);
      });
      // Short labels: badges, table headings, number tiles, field and switch labels, by their words.
      const hinted = new Set<Element>();
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let k = 0;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const words = node.nodeValue?.trim();
        const el = node.parentElement;
        if (!words || words.length > 60 || !el || hinted.has(el)) continue;
        if (el.closest(SKIP_TERM) || el.getAttribute("title")) continue;
        if (el.hasAttribute("data-hint") && !el.hasAttribute(AUTO_TERM)) continue;
        const labelLike = el.closest("th, [role=columnheader], label, dt") !== null;
        if (!labelLike && (el.textContent ?? "").trim() !== words) continue; // only labels that stand alone
        const badge = /rounded/.test(typeof el.className === "string" ? el.className : "");
        const text = termHint(portal, words, labelLike || badge);
        if (!text) continue;
        const id = `page-hint-t${k++}`;
        found[id] = text;
        setHint(el, AUTO_TERM, id, text);
        hinted.add(el);
      }
      document.querySelectorAll(`[${AUTO_TERM}]`).forEach((el) => { if (!hinted.has(el)) clearHint(el, AUTO_TERM); });

      // Form fields: the field shows its label's tooltip while it has focus.
      const fields = new Set<Element>();
      document.querySelectorAll("input:not([type=hidden]), select, textarea").forEach((f, i) => {
        const input = f as HTMLInputElement;
        if (input.closest("nav, aside, [data-no-hint]") || input.getAttribute("title")) return;
        if (input.hasAttribute("data-hint") && !input.hasAttribute(AUTO_FIELD)) return;
        const label = input.labels?.[0];
        const first = label ? Array.from(label.childNodes).map((c) => (c.nodeType === Node.TEXT_NODE ? c.nodeValue : (c as HTMLElement).innerText ?? "")).join(" ").trim().split("\n")[0] : "";
        const words = first || input.getAttribute("aria-label") || input.placeholder || "";
        const text = termHint(portal, words, true);
        if (!text) return;
        const id = `page-hint-f${i}`;
        found[id] = text;
        setHint(input, AUTO_FIELD, id, text);
        fields.add(input);
      });
      document.querySelectorAll(`[${AUTO_FIELD}]`).forEach((el) => { if (!fields.has(el)) clearHint(el, AUTO_FIELD); });

      setDescs((old) => (JSON.stringify(old) === JSON.stringify(found) ? old : found));
    };
    const soon = () => { if (!raf) raf = window.requestAnimationFrame(scan); };
    scan();
    const watch = new MutationObserver(soon);
    watch.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => { watch.disconnect(); if (raf) cancelAnimationFrame(raf); };
  }, [portal, path]);

  // Hover, keyboard focus and tap, for every element with data-hint.
  useEffect(() => {
    if (!portal) return;
    // Whether the last press was a finger (or pen), so a tap opens a heading's hint and hover is ignored.
    let finger = window.matchMedia("(hover: none)").matches;
    const press = (e: PointerEvent) => { finger = e.pointerType !== "mouse"; };
    const move = (e: PointerEvent) => { if (e.pointerType === "mouse") finger = false; };
    const target = (e: Event) => (e.target instanceof Element ? e.target.closest("[data-hint]") : null);
    const over = (e: MouseEvent) => {
      if (finger) return;
      const el = target(e);
      if (!el || el === current.current) return;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => place(el), 350);
    };
    const out = (e: MouseEvent) => {
      if (finger) return; // a phone sends "mouse left" right after a tap; tapping elsewhere hides it instead
      const el = target(e);
      if (!el) return;
      const to = e.relatedTarget instanceof Node ? e.relatedTarget : null;
      if (to && el.contains(to)) return;
      hide();
    };
    const focus = (e: FocusEvent) => {
      const el = target(e);
      if (el && el === e.target && (el as HTMLElement).matches(":focus-visible")) place(el);
    };
    const blur = (e: FocusEvent) => { if (target(e)) hide(); };
    const tap = (e: MouseEvent) => {
      if (!finger) return;
      const el = target(e);
      // Only headings open on tap; a button or link does its own job.
      if (el && (el.hasAttribute(AUTO) || el.hasAttribute(AUTO_TERM)) && !(e.target as Element).closest("a, button, input, select, textarea, label")) {
        if (current.current === el) hide(); else place(el);
        return;
      }
      hide();
    };
    const down = (e: MouseEvent) => { if (!finger && target(e)) hide(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); };
    document.addEventListener("pointerdown", press, true);
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("mouseover", over);
    document.addEventListener("mouseout", out);
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", blur);
    document.addEventListener("click", tap, true);
    document.addEventListener("mousedown", down, true);
    window.addEventListener("keydown", key);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      document.removeEventListener("pointerdown", press, true);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("mouseover", over);
      document.removeEventListener("mouseout", out);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", blur);
      document.removeEventListener("click", tap, true);
      document.removeEventListener("mousedown", down, true);
      window.removeEventListener("keydown", key);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [portal, place, hide]);

  // Keep the bubble on screen.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !shown) return;
    const h = el.offsetHeight, max = window.innerHeight - 8;
    if (shown.below) {
      if (shown.y + h > max) el.style.top = `${Math.max(8, shown.itemTop - 6 - h)}px`;
    } else {
      el.style.top = `${Math.max(8, Math.min(shown.y - h / 2, max - h))}px`;
    }
  }, [shown]);

  if (!portal) return null;
  return (
    <>
      <div hidden data-no-hint>
        {Object.entries(descs).map(([id, text]) => <span key={id} id={id}>{text}</span>)}
      </div>
      {shown && shown.path === path ? (
        <div
          ref={box}
          data-no-hint
          role="presentation"
          aria-hidden="true"
          className="pointer-events-none fixed z-[200] rounded-[10px] bg-[#0F2440] px-3 py-2 text-left font-inter text-[13px] font-normal normal-case leading-[1.45] tracking-normal text-[#E6EDF7] shadow-[0_8px_24px_rgba(4,12,28,0.35)] ring-1 ring-[#2A4466]"
          style={{ left: shown.x, top: shown.below ? shown.y : shown.y - 20, width: `min(${WIDTH}px, calc(100vw - 16px))` }}
        >
          {shown.text}
        </div>
      ) : null}
    </>
  );
}
