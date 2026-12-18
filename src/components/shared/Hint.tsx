"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type MouseEvent } from "react";

type Shown = { text: string; title?: string; x: number; y: number; below: boolean; itemTop: number };
const WIDTH = 280;
const GAP = 10;

/**
 * Tooltips for menu items and page items. `bind(text, title?)` returns props for the element and a hidden
 * description for screen readers; `bubble` is rendered once by the caller. Shows after a short pause on hover,
 * at once on keyboard focus, and hides on Escape, scroll or leaving. Fixed position, so a scrolling menu
 * doesn't clip it; it sits to the right of the item, or below it where there is no room (a phone's menu).
 */
export function useHint() {
  const base = useId();
  const [shown, setShown] = useState<Shown | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const box = useRef<HTMLDivElement | null>(null);

  // Keep the bubble on screen: a side bubble moves up from the bottom edge; a bubble below the item flips above it.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !shown) return;
    const h = el.offsetHeight, max = window.innerHeight - 8;
    if (shown.below) {
      if (shown.y + h > max) el.style.top = `${Math.max(8, shown.itemTop - 6 - h)}px`;
    } else {
      const top = Math.min(Math.max(8, shown.y - h / 2), max - h);
      el.style.top = `${Math.max(8, top)}px`;
    }
  }, [shown]);

  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setShown(null);
  }, []);

  useEffect(() => {
    if (!shown) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); };
    window.addEventListener("keydown", key);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [shown, hide]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const place = (el: Element, text: string, title?: string, below = false) => {
    const r = el.getBoundingClientRect();
    const right = !below && r.right + GAP + WIDTH <= window.innerWidth - 8;
    setShown(right
      ? { text, title, x: r.right + GAP, y: r.top + r.height / 2, below: false, itemTop: r.top }
      : { text, title, x: Math.max(8, Math.min(r.left, window.innerWidth - WIDTH - 8)), y: r.bottom + 6, below: true, itemTop: r.top });
  };

  /** `below`: always under the item, for a menu across the top of the page. */
  const bind = (key: string, text: string | undefined, title?: string, below = false) => {
    if (!text) return { props: {}, description: null };
    const id = `${base}-${key}`;
    return {
      props: {
        "aria-describedby": id,
        onMouseEnter: (e: MouseEvent<HTMLElement>) => {
          const el = e.currentTarget;
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => place(el, text, title, below), 350);
        },
        onMouseLeave: hide,
        onFocus: (e: FocusEvent<HTMLElement>) => { if (e.currentTarget.matches(":focus-visible")) place(e.currentTarget, text, title, below); },
        onBlur: hide,
        onMouseDown: hide,
      },
      description: <span id={id} hidden>{text}</span>,
    };
  };

  const bubble = shown ? (
    <div
      ref={box}
      role="presentation"
      aria-hidden="true"
      className="pointer-events-none fixed z-[200] rounded-[10px] bg-[#0F2440] px-3 py-2 text-left text-[13px] font-normal leading-[1.45] text-[#E6EDF7] shadow-[0_8px_24px_rgba(4,12,28,0.35)] ring-1 ring-[#2A4466]"
      style={{ left: shown.x, top: shown.below ? shown.y : shown.y - 20, width: WIDTH }}
    >
      {shown.title ? <span className="mb-0.5 block text-[13.5px] font-semibold text-white">{shown.title}</span> : null}
      {shown.text}
    </div>
  ) : null;

  return { bind, bubble, hide };
}
