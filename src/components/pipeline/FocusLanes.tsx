"use client";

import { useRef, useState, useSyncExternalStore, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { ProjectCard, type ProjectCardView } from "./ProjectCard";
import s from "./focus-lanes.module.css";

export type FocusLaneItem = { id: string; view: ProjectCardView };

export type FocusLane = {
  key: string;
  n: number;
  label: string;
  /** Every deal in the stage, including any not loaded here. */
  count: number;
  valueText: string | null;
  accent: string;
  /** Late deals among those loaded. */
  lateCount: number;
  items: FocusLaneItem[];
  /** Deals in the stage that aren't loaded on the board. */
  more: number;
  onMore?: () => void;
};

const KEY = (boardId: string) => `easylink.pipeline.open.${boardId}`;
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function remembered(boardId: string): string | null {
  try {
    return window.localStorage.getItem(KEY(boardId));
  } catch {
    return null;
  }
}
function remember(boardId: string, key: string) {
  try {
    window.localStorage.setItem(KEY(boardId), key);
  } catch {
    /* storage blocked: kept for this visit only */
  }
  listeners.forEach((fn) => fn());
}

/** The lane to open first: the one with the most late deals, else the first with any deals. */
function busiest(lanes: FocusLane[]): string | null {
  let best: FocusLane | null = null;
  for (const l of lanes) if (l.lateCount > 0 && (!best || l.lateCount > best.lateCount)) best = l;
  return (best ?? lanes.find((l) => l.items.length) ?? lanes[0])?.key ?? null;
}

/**
 * Focus lanes (Pipeline v2): all stages stay on screen. One lane is open and
 * shows big, clear cards; the others are slim lanes with a picture token per
 * deal (red ! when late). Click a slim lane, use the arrow keys on a lane
 * heading, or on a phone tap a stage tile or swipe, to open another stage.
 * Hovering a token shows that deal's full card.
 */
export function FocusLanes({
  boardId,
  lanes,
  renderCard,
  laneProps,
  isDropTarget,
}: {
  boardId: string;
  lanes: FocusLane[];
  /** The open lane's card, so a board can wrap it (drag, move menu). */
  renderCard: (lane: FocusLane, item: FocusLaneItem) => ReactNode;
  /** Extra props for a lane (drop target for drag and drop). */
  laneProps?: (key: string) => HTMLAttributes<HTMLElement>;
  isDropTarget?: (key: string) => boolean;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const saved = useSyncExternalStore(subscribe, () => remembered(boardId), () => null);
  const valid = (k: string | null) => (k && lanes.some((l) => l.key === k) ? k : null);
  const openKey = valid(picked) ?? valid(saved) ?? busiest(lanes);
  const openIndex = Math.max(0, lanes.findIndex((l) => l.key === openKey));
  const touch = useRef<{ x: number; y: number } | null>(null);

  const open = (key: string) => {
    setPicked(key);
    remember(boardId, key);
  };
  const step = (by: number) => {
    const next = lanes[openIndex + by];
    if (next) open(next.key);
  };
  const arrows = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      step(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      step(-1);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <nav className={s.rail} aria-label="Stages">
        {lanes.map((l) => (
          <button
            key={l.key}
            type="button"
            className={s.railTile}
            style={{ "--accent": l.accent } as CSSProperties}
            aria-pressed={l.key === openKey}
            onClick={() => open(l.key)}
          >
            <span className={s.railName}>
              <span className={s.railDot} />
              {l.n} · {l.label}
            </span>
            <span className={s.railCount}>
              {l.count}
              {l.lateCount ? <span className={s.railLate}>{l.lateCount} late</span> : null}
            </span>
          </button>
        ))}
      </nav>
      <div className={s.board}>
        {lanes.map((l, i) => {
          const style = { "--accent": l.accent } as CSSProperties;
          const extra = laneProps?.(l.key) ?? {};
          const drop = isDropTarget?.(l.key) ? s.drop : "";
          if (i === openIndex) {
            return (
              <section
                key={l.key}
                {...extra}
                className={`${s.open} ${drop}`}
                style={style}
                aria-label={`${l.label}, open`}
                onTouchStart={(e) => {
                  const t = e.touches[0];
                  touch.current = t ? { x: t.clientX, y: t.clientY } : null;
                }}
                onTouchEnd={(e) => {
                  const t = e.changedTouches[0];
                  const from = touch.current;
                  touch.current = null;
                  if (!t || !from) return;
                  const dx = t.clientX - from.x;
                  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(t.clientY - from.y) * 1.5) step(dx < 0 ? 1 : -1);
                }}
              >
                <div className={s.openHead} tabIndex={0} onKeyDown={arrows} aria-label={`${l.label}. Use the left and right arrow keys to open another stage.`}>
                  <span className={s.num}>{l.n}</span>
                  <span className={s.openTitle}>{l.label}</span>
                  <span className={s.openMeta}>
                    {l.count} {l.count === 1 ? "deal" : "deals"}
                    {l.valueText ? ` · ${l.valueText}` : ""}
                  </span>
                  {l.lateCount ? <span className={s.late}>{l.lateCount} late</span> : null}
                </div>
                <div className={s.openList}>
                  {l.items.map((item) => (
                    <div key={item.id} className="relative">
                      {renderCard(l, item)}
                    </div>
                  ))}
                  {l.more > 0 ? (
                    <button type="button" className={s.more} onClick={l.onMore} style={{ justifySelf: "start", fontSize: 13 }}>
                      See all {l.count}
                    </button>
                  ) : null}
                  {!l.items.length ? <span className={s.empty}>No deals in this stage</span> : null}
                </div>
              </section>
            );
          }
          return (
            <section key={l.key} {...extra} className={`${s.slim} ${drop}`} style={style} aria-label={l.label}>
              <button type="button" className={s.slimHead} onClick={() => open(l.key)} onKeyDown={arrows} title={`Open ${l.label}`}>
                <span className={s.num}>{l.n}</span>
                <span className={s.slimLabel}>{l.label}</span>
                <span className={s.slimCount}>{l.count}</span>
                {l.valueText ? <span className={s.slimValue}>{l.valueText}</span> : null}
                {l.lateCount ? <span className={s.late}>{l.lateCount} late</span> : null}
              </button>
              <div className={s.tokens}>
                {l.items.map((item) => (
                  <ProjectCard key={item.id} view={item.view} size="token" />
                ))}
                {l.more > 0 ? (
                  <button type="button" className={s.more} onClick={l.onMore}>
                    +{l.more}
                  </button>
                ) : null}
                {!l.count ? <span className={s.empty}>No deals</span> : null}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
