"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { ProjectCard, type CardFaceSize, type ProjectCardView } from "./ProjectCard";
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

/** Deal rows shown in a column at rest; the rest are behind "+N more" (opens the column). */
/** Cards per column on load: whole cards, sized so three fill the column. */
const REST_ROWS = 3;
const PHONE = "(max-width: 899px)";
const MOUSE = "(hover: hover) and (pointer: fine)";
function media(query: string) {
  return {
    subscribe: (fn: () => void) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", fn);
      return () => m.removeEventListener("change", fn);
    },
    get: () => window.matchMedia(query).matches,
  };
}
const phoneMedia = media(PHONE);

/**
 * Focus lanes (Pipeline v3, design on the pipeline cards canvas). Since 23 Dec 2026
 * the stages run top to bottom on a computer, one band each, like the stage rail:
 * - At rest every band shows its first three cards in a row.
 * - Clicking a column opens it: it grows to full-card width (big, clear cards)
 *   and the other stages shrink to slim lanes of picture tokens.
 * - When the mouse leaves the open column, all columns ease back to equal.
 *   Keyboard: Enter on a heading opens, Escape or tabbing out closes. Touch:
 *   tapping outside the open column closes it.
 * - Phone: stage tiles across the top and one stage of full cards below.
 */
export function FocusLanes({
  lanes,
  renderCard,
  laneProps,
  isDropTarget,
}: {
  boardId: string;
  lanes: FocusLane[];
  /** A deal's card, so a board can wrap it (drag, move menu). */
  renderCard: (lane: FocusLane, item: FocusLaneItem, face: CardFaceSize) => ReactNode;
  /** Extra props for a lane (drop target for drag and drop). */
  laneProps?: (key: string) => HTMLAttributes<HTMLElement>;
  isDropTarget?: (key: string) => boolean;
}) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [phoneKey, setPhoneKey] = useState<string | null>(null);
  const phone = useSyncExternalStore(phoneMedia.subscribe, phoneMedia.get, () => false);
  const openRef = useRef<HTMLElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  // On a phone one stage is always shown: the one tapped, else the first with deals.
  const phoneOpen = phoneKey ?? lanes.find((l) => l.items.length)?.key ?? lanes[0]?.key ?? null;
  const shownKey = phone ? phoneOpen : openKey;
  const shownIndex = lanes.findIndex((l) => l.key === shownKey);

  // Touch screens have no mouse-leave: a tap outside the open column closes it.
  useEffect(() => {
    if (!openKey || phone) return;
    const outside = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      if (openRef.current && !openRef.current.contains(e.target as Node)) setOpenKey(null);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [openKey, phone]);

  const step = (by: number) => {
    const next = lanes[Math.max(0, shownIndex) + by];
    if (!next) return;
    if (phone) setPhoneKey(next.key);
    else setOpenKey(next.key);
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === "Escape") setOpenKey(null);
    else if ((e.key === "ArrowRight" || e.key === "ArrowDown") && shownKey) {
      e.preventDefault();
      step(1);
    } else if ((e.key === "ArrowLeft" || e.key === "ArrowUp") && shownKey) {
      e.preventDefault();
      step(-1);
    }
  };
  /** While a column is shut, a click anywhere in it (a deal included) opens it first. */
  const openOnClick = (key: string) => (e: MouseEvent) => {
    if (openKey === key) return;
    if ((e.target as HTMLElement).closest("[data-lane-menu]")) return;
    e.preventDefault();
    e.stopPropagation();
    setOpenKey(key);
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
            aria-pressed={l.key === phoneOpen}
            onClick={() => setPhoneKey(l.key)}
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
      <div className={`${s.board} ${shownKey ? s.boardOpen : ""}`}>
        {lanes.map((l, i) => {
          const style = { "--accent": l.accent } as CSSProperties;
          const extra = laneProps?.(l.key) ?? {};
          const drop = isDropTarget?.(l.key) ? s.drop : "";
          const meta = (
            <>
              {l.count} {l.count === 1 ? "deal" : "deals"}
              {l.valueText ? ` · ${l.valueText}` : ""}
            </>
          );

          if (i === shownIndex) {
            return (
              <section
                key={l.key}
                ref={openRef}
                {...extra}
                className={`${s.lane} ${s.open} ${drop}`}
                style={style}
                aria-label={`${l.label}, open`}
                onMouseLeave={(e) => {
                  if (phone) return;
                  // Leaving into the floating move menu doesn't count.
                  const to = e.relatedTarget;
                  if (to instanceof Node && (to as HTMLElement).closest?.("[role=menu]")) return;
                  if (window.matchMedia(MOUSE).matches) setOpenKey(null);
                }}
                onBlur={(e) => {
                  if (phone) return;
                  const to = e.relatedTarget;
                  if (to instanceof Node && e.currentTarget.contains(to)) return;
                  if (to instanceof Node) setOpenKey(null);
                }}
                onTouchStart={(e) => {
                  const t = e.touches[0];
                  touch.current = t ? { x: t.clientX, y: t.clientY } : null;
                }}
                onTouchEnd={(e) => {
                  const t = e.changedTouches[0];
                  const from = touch.current;
                  touch.current = null;
                  if (!phone || !t || !from) return;
                  const dx = t.clientX - from.x;
                  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(t.clientY - from.y) * 1.5) step(dx < 0 ? 1 : -1);
                }}
              >
                <div className={s.openHead} tabIndex={0} onKeyDown={keys} aria-label={`${l.label}. Escape closes it; arrow keys open the next or previous stage.`}>
                  <span className={s.num}>{l.n}</span>
                  <span className={s.openTitle}>{l.label}</span>
                  <span className={s.openMeta}>{meta}</span>
                  {l.lateCount ? <span className={s.late}>{l.lateCount} late</span> : null}
                </div>
                <div className={s.openList}>
                  {l.items.map((item) => (
                    <div key={item.id} className="relative">
                      {renderCard(l, item, "lane")}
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

          if (shownKey) {
            // Another column is open: this one is a slim lane of picture tokens.
            return (
              <section key={l.key} {...extra} className={`${s.lane} ${s.slim} ${drop}`} style={style} aria-label={l.label}>
                <button type="button" className={s.slimHead} onClick={() => setOpenKey(l.key)} onKeyDown={keys} title={`Open ${l.label}`}>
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
          }

          // At rest: every column the same width, deals as slim rows.
          return (
            <section
              key={l.key}
              {...extra}
              className={`${s.lane} ${s.rest} ${drop}`}
              style={style}
              aria-label={l.label}
              onClickCapture={openOnClick(l.key)}
            >
              <button type="button" className={s.restHead} onClick={() => setOpenKey(l.key)} onKeyDown={keys} title={`Open ${l.label}`}>
                <span className={s.num}>{l.n}</span>
                <span className={s.restLabel}>{l.label}</span>
                <span className={s.restCount}>
                  <b>{l.count}</b>
                  {l.valueText ? <span>{l.valueText}</span> : null}
                </span>
                {l.lateCount ? <span className={s.late}>{l.lateCount} late</span> : null}
              </button>
              <div className={s.rows}>
                {l.items.slice(0, REST_ROWS).map((item) => (
                  <div key={item.id} className="relative h-full min-h-0">
                    {renderCard(l, item, "full")}
                  </div>
                ))}
                {l.count > Math.min(l.items.length, REST_ROWS) ? (
                  <button type="button" className={s.more} onClick={() => setOpenKey(l.key)} style={{ gridRow: REST_ROWS + 1 }}>
                    +{l.count - Math.min(l.items.length, REST_ROWS)} more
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
