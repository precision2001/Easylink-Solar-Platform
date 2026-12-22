"use client";

import { useSyncExternalStore } from "react";
import s from "./stage-board.module.css";

export { s as stageBoard };

/** The id of a stage column, so the stage buttons can scroll to it. */
export function stageColumnId(boardId: string, stage: string): string {
  return `${boardId}-${stage}`;
}

/**
 * Stage buttons above the board on tablets and phones (hidden on a computer,
 * where every stage is already on screen): tap one to bring its column into view.
 */
export function StageJump({
  boardId,
  stages,
}: {
  boardId: string;
  stages: { key: string; label: string; count: number; accent: string }[];
}) {
  const go = (key: string) => {
    const el = document.getElementById(stageColumnId(boardId, key));
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: still ? "auto" : "smooth", inline: "start", block: "nearest" });
  };
  return (
    <nav className={s.jump} aria-label="Go to a stage">
      {stages.map((st) => (
        <button key={st.key} type="button" className={s.jumpButton} onClick={() => go(st.key)}>
          <span className={s.jumpDot} style={{ background: st.accent }} aria-hidden="true" />
          {st.label}
          <span className={s.jumpCount}>{st.count}</span>
        </button>
      ))}
    </nav>
  );
}

export type CardSize = "focus" | "full" | "small" | "rail";
const SIZE_KEY = "easylink.pipeline.cardSize";

let memorySize: CardSize = "focus";
const sizeListeners = new Set<() => void>();

function readSize(): CardSize {
  try {
    const saved = window.localStorage.getItem(SIZE_KEY);
    return saved === "small" || saved === "full" || saved === "focus" || saved === "rail" ? saved : memorySize;
  } catch {
    return memorySize; // storage blocked: the choice lasts until the page closes
  }
}

function subscribeSize(onChange: () => void) {
  sizeListeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    sizeListeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Focus lanes (default, 3 cards per column), full cards (2), small cards (4) or the stage rail, remembered on this device. */
export function useCardSize(): [CardSize, (size: CardSize) => void] {
  const size = useSyncExternalStore(subscribeSize, readSize, () => "focus" as CardSize);
  const choose = (next: CardSize) => {
    memorySize = next;
    try {
      window.localStorage.setItem(SIZE_KEY, next);
    } catch {
      /* kept in memory instead */
    }
    sizeListeners.forEach((fn) => fn());
  };
  return [size, choose];
}

export function CardSizeToggle({ size, onChange }: { size: CardSize; onChange: (size: CardSize) => void }) {
  return (
    <span className={s.sizeToggle} role="group" aria-label="Board view">
      <button type="button" className={s.sizeButton} aria-pressed={size === "focus"} onClick={() => onChange("focus")}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M3 4v16M6.5 4v16" />
          <rect x="9.5" y="4" width="8" height="16" rx="2" />
          <path d="M21 4v16" />
        </svg>
        Focus lanes
      </button>
      <button type="button" className={s.sizeButton} aria-pressed={size === "full"} onClick={() => onChange("full")}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="4" y="3" width="16" height="8" rx="2" />
          <rect x="4" y="13" width="16" height="8" rx="2" />
        </svg>
        Full cards
      </button>
      <button type="button" className={s.sizeButton} aria-pressed={size === "small"} onClick={() => onChange("small")}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M4 5h16M4 10h16M4 15h16M4 20h16" />
        </svg>
        Small cards
      </button>
      <button type="button" className={s.sizeButton} aria-pressed={size === "rail"} onClick={() => onChange("rail")}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M5 3v18" />
          <rect x="8" y="3" width="13" height="5" rx="1.5" />
          <rect x="8" y="10" width="13" height="5" rx="1.5" />
          <rect x="8" y="17" width="13" height="4" rx="1.5" />
        </svg>
        Stage rail
      </button>
    </span>
  );
}
