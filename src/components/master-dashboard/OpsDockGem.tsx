"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * A dock button drawn as the EasyLink AI gem (same pin shape, galaxy colours,
 * glowing edge, gold lettering, pulsing glow and idle bob as the EasyLink AI
 * chat button). Drag it anywhere on screen; its position is remembered per
 * browser. A plain click (no drag) runs `onActivate`.
 */

export type Pos = { x: number; y: number };
export type GemTone = "alert" | "warn" | "ok" | "idle";

export const GEM_W = 78;
export const GEM_H = 102;
const MARGIN = 8;
const DRAG_THRESHOLD_PX = 6;

function clampPos(p: Pos): Pos {
  if (typeof window === "undefined") return p;
  return {
    x: Math.min(Math.max(p.x, MARGIN), Math.max(MARGIN, window.innerWidth - GEM_W - MARGIN)),
    y: Math.min(Math.max(p.y, MARGIN), Math.max(MARGIN, window.innerHeight - GEM_H - MARGIN)),
  };
}

function readPos(key: string): Pos | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<Pos>;
    return typeof p.x === "number" && typeof p.y === "number" ? clampPos({ x: p.x, y: p.y }) : null;
  } catch {
    return null; // blocked or malformed storage: keep the default spot
  }
}

const TONE_COLOUR: Record<GemTone, string> = {
  alert: "#EF4444",
  warn: "#F59E0B",
  ok: "#22C55E",
  idle: "#94A3B8",
};

type Props = {
  storageKey: string;
  /** Where it sits until someone drags it: pixels from the bottom-left corner. */
  defaultBottom: number;
  defaultLeft: number;
  icon: "chat" | "warning" | "check";
  label: string;
  value: string;
  tone: GemTone;
  ariaLabel: string;
  expanded: boolean;
  onActivate: (rect: DOMRect) => void;
};

export function OpsDockGem({ storageKey, defaultBottom, defaultLeft, icon, label, value, tone, ariaLabel, expanded, onActivate }: Props) {
  const uid = useId().replace(/:/g, "");
  // The dock renders only after its data has loaded in the browser, so the
  // saved spot can be read straight into the first state (no server render).
  const [pos, setPos] = useState<Pos | null>(() => readPos(storageKey));
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ id: number; sx: number; sy: number; px: number; py: number; moved: boolean } | null>(null);
  const draggedRef = useRef(false);

  useEffect(() => {
    const onResize = () => setPos((p) => (p ? clampPos(p) : p));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  function down(e: React.PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    dragRef.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, px: pos?.x ?? r.left, py: pos?.y ?? r.top, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function move(e: React.PointerEvent<HTMLButtonElement>) {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
      d.moved = true;
      draggedRef.current = true;
      setDragging(true);
    }
    if (d.moved) setPos(clampPos({ x: d.px + dx, y: d.py + dy }));
  }

  function up(e: React.PointerEvent<HTMLButtonElement>) {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    dragRef.current = null;
    setDragging(false);
    if (d.moved) {
      setPos((p) => {
        if (p) {
          try {
            localStorage.setItem(storageKey, JSON.stringify(p));
          } catch {
            /* ignore */
          }
        }
        return p;
      });
    }
  }

  function click(e: React.MouseEvent<HTMLButtonElement>) {
    // Dropping after a drag also fires a click: swallow it.
    if (draggedRef.current) {
      draggedRef.current = false;
      return;
    }
    onActivate(e.currentTarget.getBoundingClientRect());
  }

  const dot = TONE_COLOUR[tone];
  const g = (n: string) => `${n}-${uid}`;

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-expanded={expanded}
      title={`${ariaLabel}. Drag to move.`}
      style={pos ? { left: pos.x, top: pos.y } : { left: defaultLeft, bottom: defaultBottom }}
      className={`ops-gem fixed z-[110] flex touch-none select-none items-center justify-center cursor-grab active:cursor-grabbing focus:outline-none ${dragging ? "ai-bot-dragging" : ""} ${tone === "alert" ? "ops-gem-alert" : ""}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onClick={click}
    >
      <span className="relative flex items-center justify-center">
        <span className="ai-bot-glow" aria-hidden />
        <svg
          className="ai-bot-bob ops-gem-svg relative"
          width={GEM_W}
          height={GEM_H}
          viewBox="0 0 100 130"
          aria-hidden
          focusable="false"
        >
          <defs>
            <linearGradient id={g("body")} x1="0" y1="0" x2="0.35" y2="1">
              <stop offset="0" stopColor="#2F5BEA" />
              <stop offset="0.45" stopColor="#4B2FB8" />
              <stop offset="0.8" stopColor="#2A1670" />
              <stop offset="1" stopColor="#120C3D" />
            </linearGradient>
            <radialGradient id={g("nebula")} cx="0.7" cy="0.75" r="0.5">
              <stop offset="0" stopColor="#E25BD8" stopOpacity="0.55" />
              <stop offset="1" stopColor="#E25BD8" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={g("shine")} cx="0.3" cy="0.1" r="0.6">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.35" />
              <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={g("edge")} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#7DD3FC" />
              <stop offset="0.5" stopColor="#A78BFA" />
              <stop offset="1" stopColor="#F0ABFC" />
            </linearGradient>
            <clipPath id={g("clip")}>
              <path d={GEM_PATH} />
            </clipPath>
          </defs>

          <path d={GEM_PATH} fill={`url(#${g("body")})`} />
          <g clipPath={`url(#${g("clip")})`}>
            <rect width="100" height="130" fill={`url(#${g("nebula")})`} />
            {/* Neon grid, as on the EasyLink AI badge */}
            <g stroke="#F0ABFC" strokeOpacity="0.28" strokeWidth="0.6">
              <path d="M-10 40 L60 70 M10 30 L90 66 M40 28 L110 60 M-10 62 L60 36 M20 70 L100 36 M50 72 L110 46" />
            </g>
            {STARS.map(([x, y, r, delay]) => (
              <circle key={`${x}-${y}`} className="ops-gem-star" cx={x} cy={y} r={r} fill="#FFFFFF" style={{ animationDelay: `${delay}s` }} />
            ))}
            <rect width="100" height="130" fill={`url(#${g("shine")})`} />
          </g>
          <path d={GEM_PATH} fill="none" stroke={`url(#${g("edge")})`} strokeWidth="3" className="ops-gem-edge" />

          {/* Icon in the same gold as the badge's flower */}
          <g fill="#FFD60A" stroke="#FFD60A" transform="translate(50 26) scale(0.78) translate(-50 -31)">
            {icon === "chat" && (
              <path strokeWidth="0" d="M38 17h24a6 6 0 0 1 6 6v11a6 6 0 0 1-6 6H49l-8 7v-7h-3a6 6 0 0 1-6-6V23a6 6 0 0 1 6-6z" />
            )}
            {icon === "warning" && (
              <>
                <path strokeWidth="2" strokeLinejoin="round" d="M50 16 L68 46 H32 Z" />
                <path stroke="#2A1670" strokeWidth="3.4" strokeLinecap="round" d="M50 27 V36" />
                <circle cx="50" cy="41.5" r="2" fill="#2A1670" stroke="none" />
              </>
            )}
            {icon === "check" && (
              <>
                <circle cx="50" cy="31" r="14" strokeWidth="0" />
                <path fill="none" stroke="#2A1670" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" d="M43 31 L48 36 L57 26" />
              </>
            )}
          </g>

          <text x="50" y="52" textAnchor="middle" fill="#FFD60A" fontSize="11" fontWeight="800" letterSpacing="1.4" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace">
            {label}
          </text>

          {/* Glass pill, like the badge's "AI" pill */}
          <rect x="9" y="58" width="82" height="24" rx="12" fill="#BAE6FD" fillOpacity="0.2" stroke="#E0F2FE" strokeOpacity="0.85" strokeWidth="1.2" />
          <text x="50" y="75.5" textAnchor="middle" fill="#FFC21A" fontSize="16" fontWeight="800" style={{ filter: "drop-shadow(0 0 3px rgba(247,141,0,0.9))" }} fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace">
            {value}
          </text>

          {/* Status light near the point: red urgent, amber waiting, green clear */}
          <circle cx="50" cy="100" r="4.5" fill={dot} className={tone === "alert" ? "ops-gem-dot-pulse" : undefined} />
          <circle cx="50" cy="100" r="4.5" fill="none" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="1" />
        </svg>
      </span>
    </button>
  );
}

/** Rounded top, sides narrowing to a point: the EasyLink AI badge outline. */
const GEM_PATH = "M24 4 H76 Q95 4 95 23 V64 Q95 74 88 84 L57 122 Q50 131 43 122 L12 84 Q5 74 5 64 V23 Q5 4 24 4 Z";

const STARS: Array<[number, number, number, number]> = [
  [18, 14, 0.9, 0], [82, 12, 0.7, 0.8], [26, 48, 0.6, 1.6], [76, 44, 0.9, 0.4],
  [12, 34, 0.5, 2.2], [88, 30, 0.6, 1.2], [36, 98, 0.7, 0.6], [64, 95, 0.8, 1.9],
  [44, 116, 0.5, 2.6], [60, 8, 0.5, 1.4],
];
