"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { PipelineProjectType } from "@/lib/admin/pipeline-card";
import s from "./project-card.module.css";

/**
 * The EasyLink pipeline card (design 21 Dec 2026, claude/pipeline-cards-design.md):
 * the project type sets the picture, the sales stage sets the colour.
 * Compact, so a board shows all eight stages and three cards per column on
 * one screen: the card fills the height its board row gives it, and the
 * picture takes whatever height the text leaves. On a device with a mouse,
 * hovering shows a 1.65× copy above the board (kept on screen, not clipped
 * by the column's scroll). Every value comes from the caller; a missing
 * value says so.
 */

export const CARD_ZOOM = 1.65;

export type ProjectCardMetric = {
  key: string;
  label: string;
  value: string;
  icon: "sun" | "battery" | "money" | "star" | "gauge" | "bolt";
};

export type ProjectCardView = {
  href: string;
  type: PipelineProjectType;
  typeLabel: string;
  customerName: string;
  /** "Colyton NSW 2760", or null when the address doesn't hold a suburb. */
  suburbLine: string | null;
  /** True when the suburb is known but the postcode isn't. */
  postcodeMissing: boolean;
  stageIndex: number;
  stageLabel: string;
  accent: string;
  status: { tone: "late" | "soon" | "ok"; label: string } | null;
  metrics: ProjectCardMetric[];
  /** Only when the job really has one (e.g. a drone-cleaning membership). */
  addon: { title: string; text: string } | null;
  nextTitle: string | null;
  dueText: string | null;
  dueLate: boolean;
  ownerInitials: string | null;
  ownerName: string | null;
  busy?: boolean;
  /** Keep the top-right corner clear for a menu button placed over the card. */
  menuSpace?: boolean;
  /** Electricity supply at the site, when the lead records it. */
  supplyPhase?: "single" | "three" | null;
  /** System size and battery, when the lead records them. */
  systemKw?: number | null;
  batteryKwh?: number | null;
};

/** "6.6 kW · 13.5 kWh", "6.6 kW", "13.5 kWh battery", or null when neither is known. */
export function sizeLine(kw: number | null | undefined, kwh: number | null | undefined, tight = false): string | null {
  const sp = tight ? "" : " ";
  const k = typeof kw === "number" && kw > 0 ? (kw >= 1000 ? `${+(kw / 1000).toFixed(2)}${sp}MW` : `${+kw.toFixed(1)}${sp}kW`) : null;
  const b = typeof kwh === "number" && kwh > 0 ? `${+kwh.toFixed(1)}${sp}kWh` : null;
  if (k && b) return `${k} · ${b}`;
  if (k) return k;
  if (b) return tight ? b : `${b} battery`;
  return null;
}

/** "single", "three", "1", "3", "SINGLE_PHASE"… → the card's wording; anything else is unknown. */
export function readPhase(raw: unknown): "single" | "three" | null {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const v = String(raw).toLowerCase();
  if (v === "1" || v.startsWith("single") || v.startsWith("1-") || v.startsWith("1 ")) return "single";
  if (v === "3" || v.startsWith("three") || v.startsWith("3-") || v.startsWith("3 ")) return "three";
  return null;
}

const PICTURE: Record<PipelineProjectType, { src: string; fit: "cover" | "contain" }> = {
  residential: { src: "/images/pipeline/residential.webp", fit: "cover" },
  commercial: { src: "/images/pipeline/commercial.webp", fit: "cover" },
  apartments: { src: "/images/pipeline/apartments.webp", fit: "cover" },
  farm: { src: "/images/pipeline/solar-farm.webp", fit: "cover" },
  solarBattery: { src: "/images/pipeline/solar-battery.webp", fit: "contain" },
  battery: { src: "/images/pipeline/home-battery.webp", fit: "contain" },
};

const SHORT_TYPE: Record<PipelineProjectType, string> = {
  residential: "Residential",
  commercial: "Commercial",
  apartments: "Apartments",
  farm: "Solar farm",
  solarBattery: "Solar + battery",
  battery: "Home battery",
};

/** Pill words short enough for a narrow card. */
function pillWords(label: string): string {
  return label === "No next action" ? "No action" : label;
}

function Pin(): ReactNode {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" className={s.lineIcon}>
      <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}

/** The status in words when a card has no due line of its own ("No action"); nothing when on track. */
function statusWords(view: ProjectCardView): string | null {
  return view.status && view.status.tone !== "ok" ? pillWords(view.status.label) : null;
}

function CardFace({ view }: { view: ProjectCardView }) {
  const pic = PICTURE[view.type];
  const figures = view.metrics.filter((m) => m.value && m.value !== "—").slice(0, 2);
  const footLine = view.dueLate ? view.dueText : (view.nextTitle ?? view.dueText ?? statusWords(view));
  const footTone = view.dueLate || (!view.nextTitle && !view.dueText && view.status?.tone === "late") ? s.dueLate : !view.nextTitle && view.status?.tone === "soon" ? s.dueSoon : "";
  return (
    <>
      <span className={s.picture}>
        <Image src={pic.src} alt="" fill sizes="(max-width: 640px) 80vw, 360px" draggable={false} style={{ objectFit: pic.fit }} />
        {view.addon ? (
          <span className={s.addon} title={`${view.addon.title}: ${view.addon.text}`}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M2.5 5.5h6M15.5 5.5h6M5.5 5.5V8M18.5 5.5V8" />
              <rect x="8" y="8" width="8" height="5" rx="2" />
              <path d="M10 13l-1.5 3M14 13l1.5 3" />
            </svg>
            <span className={s.srOnly}>{view.addon.title}</span>
          </span>
        ) : null}
      </span>

      <span className={s.kickerRow}>
        <span className={s.kicker}>{SHORT_TYPE[view.type]}</span>
        {view.ownerInitials ? (
          <span className={s.owner} title={view.ownerName ? `Owner: ${view.ownerName}` : "Owner"}>
            {view.ownerInitials}
          </span>
        ) : (
          <span className={s.ownerEmpty} title="No owner yet" />
        )}
      </span>

      {view.customerName ? (
        <strong className={s.customer}>{view.customerName}</strong>
      ) : (
        <span className={`${s.customer} ${s.missing}`}>No customer name</span>
      )}
      <span className={s.place}>
        <Pin />
        {view.suburbLine ? (
          <span className={s.placeText}>
            {view.suburbLine}
            {view.postcodeMissing ? <span className={s.missing}> · no postcode</span> : null}
          </span>
        ) : (
          <span className={`${s.placeText} ${s.missing}`}>No suburb or postcode</span>
        )}
      </span>

      <span className={s.figures}>
        {figures.length ? (
          figures.map((m) => (
            <span key={m.key} className={s.figure}>
              <b>{m.value}</b> <span>{m.label.toLowerCase()}</span>
            </span>
          ))
        ) : (
          <span className={s.missing}>No figures yet</span>
        )}
      </span>

      <span className={s.dots} aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => (
          <span key={i} className={`${s.dot} ${i <= view.stageIndex ? s.dotOn : ""} ${i === view.stageIndex ? s.dotNow : ""}`} />
        ))}
      </span>
      <span className={s.stage}>
        {view.stageIndex + 1}/8 · {view.stageLabel}
      </span>
      {footLine ? <span className={`${s.next} ${footTone}`}>{footLine}</span> : null}
    </>
  );
}

function SmallFace({ view }: { view: ProjectCardView }) {
  const pic = PICTURE[view.type];
  const money = view.metrics.find((m) => m.icon === "money" && m.value && m.value !== "—");
  return (
    <>
      <span className={s.thumb}>
        <Image src={pic.src} alt="" fill sizes="48px" draggable={false} style={{ objectFit: pic.fit }} />
        {view.status ? (
          <span className={`${s.smallMark} ${s.thumbMark} ${s[`pill_${view.status.tone}`]}`} title={view.status.label}>
            {view.status.tone === "late" ? "!" : view.status.tone === "soon" ? "…" : "✓"}
          </span>
        ) : null}
      </span>
      <span className={s.smallText}>
        {view.customerName ? (
          <strong className={s.smallName}>{view.customerName}</strong>
        ) : (
          <span className={`${s.smallName} ${s.missing}`}>No customer name</span>
        )}
        {view.suburbLine ? (
          <span className={s.smallPlace}>
            {view.suburbLine}
            {view.postcodeMissing ? <span className={s.missing}> · no postcode</span> : null}
          </span>
        ) : (
          <span className={`${s.smallPlace} ${s.missing}`}>No suburb or postcode</span>
        )}
        {(() => {
          const size = sizeLine(view.systemKw, view.batteryKwh, true);
          return size ? (
            <span className={s.smallSize}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z" />
              </svg>
              {size}
            </span>
          ) : (
            <span className={`${s.smallSize} ${s.missing}`}>No system size yet</span>
          );
        })()}
      </span>
      {money ? (
        <span className={s.smallSide}>
          <span className={s.smallValue}>{money.value}</span>
        </span>
      ) : null}
    </>
  );
}

const STAT_ICON: Record<ProjectCardMetric["icon"], ReactNode> = {
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
    </>
  ),
  battery: (
    <>
      <rect x="7" y="4.5" width="10" height="17" rx="2.2" />
      <path d="M10 2.5h4M13 8.5l-2.6 4.5h3.2L11 17.5" />
    </>
  ),
  money: (
    <>
      <path d="M12 2.5 4.5 5.5v6c0 5 3.3 8.4 7.5 10 4.2-1.6 7.5-5 7.5-10v-6z" />
      <path d="M14.5 9.3c-.5-1-1.4-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2 0 2.8 5 1.3 5 4 0 1.2-1.1 2-2.5 2-1.2 0-2.2-.5-2.7-1.5M12 6.3v1.5M12 16v1.5" />
    </>
  ),
  star: <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />,
  gauge: (
    <>
      <path d="M4 17a8 8 0 1 1 16 0" />
      <path d="m12 17 4-5" />
    </>
  ),
  bolt: <path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z" />,
};

const LANE_KICKER: Record<PipelineProjectType, string> = {
  residential: "Residential solar",
  commercial: "Commercial solar",
  apartments: "Apartment solar",
  farm: "Solar farm",
  solarBattery: "Solar + battery",
  battery: "Home battery",
};

/** The big, clear card in an open Focus lane (design: Pipeline v2, Focus lanes). */
function LaneFace({ view }: { view: ProjectCardView }) {
  const pic = PICTURE[view.type];
  const figures = view.metrics.slice(0, 3);
  return (
    <>
      <span className={s.laneHero}>
        <span className={s.laneArt}>
          <Image src={pic.src} alt="" fill sizes="200px" draggable={false} style={{ objectFit: pic.fit }} />
        </span>
        <span className={`${s.laneHead} ${view.menuSpace ? s.laneHeadMenu : ""}`}>
          <span className={s.laneKicker}>{LANE_KICKER[view.type]}</span>
          {view.customerName ? (
            <strong className={s.laneName}>{view.customerName}</strong>
          ) : (
            <span className={`${s.laneName} ${s.missing}`}>No customer name</span>
          )}
          <span className={s.lanePlace}>
            <Pin />
            {view.suburbLine ? (
              <span>
                {view.suburbLine}
                {view.postcodeMissing ? <span className={s.missing}> · no postcode</span> : null}
              </span>
            ) : (
              <span className={s.missing}>No suburb or postcode</span>
            )}
          </span>
          <span className={s.lanePlace}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={s.lineIcon}>
              <path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z" />
            </svg>
            {view.supplyPhase ? (
              <span>{view.supplyPhase === "single" ? "Single phase" : "Three phase"}</span>
            ) : (
              <span className={s.missing}>Phase not recorded</span>
            )}
          </span>
        </span>
      </span>
      {figures.length ? (
        <span className={s.laneStats}>
          {figures.map((m) => (
            <span key={m.key} className={s.laneStat}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={s.laneStatIcon}>
                {STAT_ICON[m.icon]}
              </svg>
              <span className={s.laneStatLabel}>{m.label}</span>
              <span className={s.laneStatValue}>{m.value}</span>
            </span>
          ))}
        </span>
      ) : null}
      {view.addon ? (
        <span className={s.laneAddon}>
          <span className={s.laneAddonTitle}>{view.addon.title}</span> · {view.addon.text}
        </span>
      ) : null}
      <span className={s.laneFoot}>
        <span className={s.laneDots} aria-hidden="true">
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i} className={`${s.dot} ${i <= view.stageIndex ? s.dotOn : ""} ${i === view.stageIndex ? s.dotNow : ""}`} />
          ))}
        </span>
        <span className={s.laneFootRow}>
          <span className={s.laneFootCopy}>
            <span className={s.laneStage}>
              Stage {view.stageIndex + 1} of 8 · {view.stageLabel}
            </span>
            {view.nextTitle ? <span className={s.laneNext}>{view.nextTitle}</span> : null}
            {view.dueText ? (
              <span className={`${s.laneDue} ${view.dueLate ? s.dueLate : view.status?.tone === "soon" ? s.dueSoon : ""}`}>{view.dueText}</span>
            ) : statusWords(view) ? (
              <span className={`${s.laneDue} ${view.status?.tone === "late" ? s.dueLate : s.dueSoon}`}>{statusWords(view)}</span>
            ) : null}
          </span>
          {view.ownerInitials ? (
            <span className={s.laneOwner} title={view.ownerName ? `Owner: ${view.ownerName}` : "Owner"}>
              {view.ownerInitials}
            </span>
          ) : (
            <span className={s.laneOwnerEmpty} title="No owner yet" />
          )}
        </span>
      </span>
    </>
  );
}

/** One deal in a slim Focus lane: its picture, a red ! when late, and a short name. */
function TokenFace({ view }: { view: ProjectCardView }) {
  const pic = PICTURE[view.type];
  const short = view.customerName ? view.customerName.split(/\s+/).slice(0, 2).map((w, i) => (i ? `${w[0]}.` : w)).join(" ") : "No name";
  return (
    <>
      <span className={s.tokenPic}>
        <Image src={pic.src} alt="" fill sizes="64px" draggable={false} style={{ objectFit: pic.fit }} />
        {view.status?.tone === "late" ? <span className={s.tokenLate} aria-hidden="true">!</span> : null}
      </span>
      <span className={s.tokenName}>{short}</span>
    </>
  );
}

type Zoom = { left: number; top: number; width: number; height: number | null };

/** Where the 1.65× copy goes: centred on the card, pushed back inside the window. */
function zoomBox(r: DOMRect, size: CardFaceSize): Zoom {
  const pad = 8;
  // A small card pops up as the full card; a token pops up as the clear lane card.
  const base =
    size === "token"
      ? { width: 300, height: 330 }
      : size === "small"
        ? { width: Math.max(r.width, 170), height: Math.max(r.width, 170) * 1.3 }
        : { width: r.width, height: r.height };
  const w = base.width * CARD_ZOOM;
  const h = base.height * CARD_ZOOM;
  const clamp = (v: number, max: number) => Math.max(pad, Math.min(v, max - pad));
  return {
    left: clamp(r.left + r.width / 2 - w / 2, window.innerWidth - w),
    top: clamp(r.top + r.height / 2 - h / 2, window.innerHeight - h),
    width: base.width,
    height: size === "token" ? null : base.height,
  };
}

export type CardFaceSize = "full" | "small" | "lane" | "token";

/** zoom={false} turns off the 1.65× hover copy (the stage rail already shows cards full size). */
export function ProjectCard({ view, size = "full", zoom: canZoom = true }: { view: ProjectCardView; size?: CardFaceSize; zoom?: boolean }) {
  const small = size === "small";
  const ref = useRef<HTMLAnchorElement>(null);
  const timer = useRef<number | null>(null);
  const [zoom, setZoom] = useState<Zoom | null>(null);

  useEffect(() => {
    if (!zoom) return;
    const hide = () => setZoom(null);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    window.addEventListener("dragstart", hide, true);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
      window.removeEventListener("dragstart", hide, true);
    };
  }, [zoom]);
  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  const enter = () => {
    // Only for a real mouse; touch screens tap straight through to the record.
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (size === "lane" || !canZoom) return; // already full size
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const r = ref.current?.getBoundingClientRect();
      if (r && r.width > 0) setZoom(zoomBox(r, size));
    }, 220);
  };
  const leave = () => {
    if (timer.current) window.clearTimeout(timer.current);
    setZoom(null);
  };

  const style = { "--accent": view.accent } as CSSProperties;
  return (
    <>
      <Link
        ref={ref}
        href={view.href}
        draggable={false}
        className={
          size === "token"
            ? `${s.token} ${zoom ? s.tokenLifted : ""}`
            : `${s.card} ${small ? s.small : ""} ${size === "lane" ? s.lane : ""} ${small && view.menuSpace ? s.smallMenu : ""} ${zoom ? s.cardLifted : ""}`
        }
        style={style}
        onMouseEnter={enter}
        onMouseLeave={leave}
        onMouseDown={leave}
        aria-label={`${view.customerName || "Customer"}, ${view.typeLabel}${view.suburbLine ? `, ${view.suburbLine}` : ""}, ${view.stageLabel}${view.status ? `, ${view.status.label}` : ""}${view.dueText ? `, ${view.dueText}` : ""}`}
      >
        {size === "token" ? (
          <TokenFace view={view} />
        ) : size === "lane" ? (
          <LaneFace view={view} />
        ) : small ? (
          <SmallFace view={view} />
        ) : (
          <CardFace view={view} />
        )}
        {view.busy ? <span className={s.busy}>Moving…</span> : null}
      </Link>
      {zoom && typeof document !== "undefined"
        ? createPortal(
            <div
              aria-hidden="true"
              inert
              className={`${s.card} ${size === "token" ? s.lane : ""} ${s.zoomed}`}
              style={{
                ...style,
                left: zoom.left,
                top: zoom.top,
                width: zoom.width,
                height: zoom.height ?? "auto",
                transform: `scale(${CARD_ZOOM})`,
              }}
            >
              {size === "token" ? <LaneFace view={view} /> : <CardFace view={view} />}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
