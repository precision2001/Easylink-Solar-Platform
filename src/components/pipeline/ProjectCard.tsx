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
};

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

function CardFace({ view }: { view: ProjectCardView }) {
  const pic = PICTURE[view.type];
  const figures = view.metrics.filter((m) => m.value && m.value !== "—").slice(0, 2);
  const footLine = view.dueLate ? view.dueText : (view.nextTitle ?? view.dueText);
  return (
    <>
      <span className={s.picture}>
        <Image src={pic.src} alt="" fill sizes="(max-width: 640px) 80vw, 360px" draggable={false} style={{ objectFit: pic.fit }} />
        {view.status ? (
          <span className={`${s.pill} ${s[`pill_${view.status.tone}`]}`}>
            <span className={s.pillMark} aria-hidden="true">
              {view.status.tone === "late" ? "!" : view.status.tone === "soon" ? "…" : "✓"}
            </span>
            {pillWords(view.status.label)}
          </span>
        ) : null}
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
      {footLine ? <span className={`${s.next} ${view.dueLate ? s.dueLate : ""}`}>{footLine}</span> : null}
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
      </span>
      <span className={s.smallSide}>
        {view.status ? (
          <span className={`${s.smallMark} ${s[`pill_${view.status.tone}`]}`} title={view.status.label}>
            {view.status.tone === "late" ? "!" : view.status.tone === "soon" ? "…" : "✓"}
          </span>
        ) : null}
        {money ? <span className={s.smallValue}>{money.value}</span> : null}
      </span>
    </>
  );
}

type Zoom = { left: number; top: number; width: number; height: number };

/** Where the 1.65× copy goes: centred on the card, pushed back inside the window. */
function zoomBox(r: DOMRect, small: boolean): Zoom {
  const pad = 8;
  // A small card pops up as the full card, at the size a full card would have in that column.
  const base = small ? { width: Math.max(r.width, 170), height: Math.max(r.width, 170) * 1.3 } : { width: r.width, height: r.height };
  const w = base.width * CARD_ZOOM;
  const h = base.height * CARD_ZOOM;
  const clamp = (v: number, max: number) => Math.max(pad, Math.min(v, max - pad));
  return {
    left: clamp(r.left + r.width / 2 - w / 2, window.innerWidth - w),
    top: clamp(r.top + r.height / 2 - h / 2, window.innerHeight - h),
    width: base.width,
    height: base.height,
  };
}

export function ProjectCard({ view, size = "full" }: { view: ProjectCardView; size?: "full" | "small" }) {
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
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const r = ref.current?.getBoundingClientRect();
      if (r && r.width > 0) setZoom(zoomBox(r, small));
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
        className={`${s.card} ${small ? s.small : ""} ${small && view.menuSpace ? s.smallMenu : ""} ${zoom ? s.cardLifted : ""}`}
        style={style}
        onMouseEnter={enter}
        onMouseLeave={leave}
        onMouseDown={leave}
        aria-label={`${view.customerName || "Customer"}, ${view.typeLabel}${view.suburbLine ? `, ${view.suburbLine}` : ""}, ${view.stageLabel}${view.status ? `, ${view.status.label}` : ""}${view.dueText ? `, ${view.dueText}` : ""}`}
      >
        {small ? <SmallFace view={view} /> : <CardFace view={view} />}
        {view.busy ? <span className={s.busy}>Moving…</span> : null}
      </Link>
      {zoom && typeof document !== "undefined"
        ? createPortal(
            <div
              aria-hidden="true"
              inert
              className={`${s.card} ${s.zoomed}`}
              style={{
                ...style,
                left: zoom.left,
                top: zoom.top,
                width: zoom.width,
                height: zoom.height,
                transform: `scale(${CARD_ZOOM})`,
              }}
            >
              <CardFace view={view} />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
