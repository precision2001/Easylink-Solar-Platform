import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { PipelineProjectType } from "@/lib/admin/pipeline-card";
import s from "./project-card.module.css";

/**
 * The EasyLink pipeline card (design 21 Dec 2026, claude/pipeline-cards-design.md):
 * the project type sets the picture and title, the sales stage sets the colour.
 * Shared by the Operations and installer pipeline boards. Every value comes from
 * the caller; a missing value shows as a dash or a "not recorded" line.
 */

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

const PICTURE: Record<PipelineProjectType, { src: string; alt: string; fit: "cover" | "contain" }> = {
  residential: { src: "/images/pipeline/residential.webp", alt: "House with solar panels", fit: "cover" },
  commercial: { src: "/images/pipeline/commercial.webp", alt: "Office building with rooftop solar", fit: "cover" },
  apartments: { src: "/images/pipeline/apartments.webp", alt: "Apartment buildings with rooftop solar", fit: "cover" },
  farm: { src: "/images/pipeline/solar-farm.webp", alt: "Rows of panels on a solar farm", fit: "cover" },
  solarBattery: { src: "/images/pipeline/solar-battery.webp", alt: "Solar panel with a battery", fit: "contain" },
  battery: { src: "/images/pipeline/home-battery.webp", alt: "House with a home battery", fit: "contain" },
};

const KICKER: Record<PipelineProjectType, string> = {
  residential: "Residential",
  commercial: "Commercial",
  apartments: "Apartments · strata",
  farm: "Utility scale",
  solarBattery: "Upgrade",
  battery: "Battery only",
};

function Icon({ name }: { name: ProjectCardMetric["icon"] }) {
  const paths: Record<ProjectCardMetric["icon"], ReactNode> = {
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
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export function ProjectCard({ view }: { view: ProjectCardView }) {
  const pic = PICTURE[view.type];
  const style = { "--accent": view.accent } as CSSProperties;
  return (
    <Link
      href={view.href}
      draggable={false}
      className={s.card}
      style={style}
      aria-label={`${view.customerName || "Customer"}, ${view.typeLabel}, ${view.stageLabel}${view.status ? `, ${view.status.label}` : ""}`}
    >
      <span className={s.hero}>
        <span className={s.picture}>
          <Image
            src={pic.src}
            alt={pic.alt}
            fill
            sizes="160px"
            draggable={false}
            style={{ objectFit: pic.fit }}
          />
        </span>
        <span className={`${s.heading} ${view.menuSpace ? s.headingMenu : ""}`}>
          <span className={s.kicker}>{KICKER[view.type]}</span>
          <strong className={s.title}>{view.typeLabel}</strong>
          {view.status ? (
            <span className={`${s.pill} ${s[`pill_${view.status.tone}`]}`}>
              {view.status.label}
              <span className={s.pillMark} aria-hidden="true">
                {view.status.tone === "late" ? "!" : view.status.tone === "soon" ? "…" : "✓"}
              </span>
            </span>
          ) : null}
        </span>
      </span>

      <span className={s.who}>
        <span className={s.line}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className={s.lineIcon}>
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
          </svg>
          {view.customerName ? (
            <span className={s.customer}>{view.customerName}</span>
          ) : (
            <span className={s.missing}>Customer name not recorded</span>
          )}
        </span>
        <span className={s.line}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className={s.lineIcon}>
            <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
            <circle cx="12" cy="9.5" r="2.5" />
          </svg>
          {view.suburbLine ? (
            <span className={s.place}>
              {view.suburbLine}
              {view.postcodeMissing ? <span className={s.missing}> · no postcode</span> : null}
            </span>
          ) : (
            <span className={s.missing}>Suburb and postcode not recorded</span>
          )}
        </span>
      </span>

      {view.metrics.length ? (
        <span className={s.metrics}>
          {view.metrics.map((m) => (
            <span key={m.key} className={s.metric}>
              <span className={s.metricIcon}>
                <Icon name={m.icon} />
              </span>
              <span className={s.metricLabel}>{m.label}</span>
              <span className={s.metricValue}>{m.value}</span>
            </span>
          ))}
        </span>
      ) : null}

      {view.addon ? (
        <span className={s.addon}>
          <span className={s.addonIcon} aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <path d="M2.5 5.5h6M15.5 5.5h6M5.5 5.5V8M18.5 5.5V8" />
              <rect x="8" y="8" width="8" height="5" rx="2" />
              <path d="M8 10.5H5.5M16 10.5h2.5M10 13l-1.5 3M14 13l1.5 3" />
            </svg>
          </span>
          <span className={s.addonCopy}>
            <span className={s.addonTitle}>{view.addon.title}</span>
            <span className={s.addonText}>{view.addon.text}</span>
          </span>
        </span>
      ) : null}

      <span className={s.foot}>
        <span className={s.dots} aria-hidden="true">
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i} className={`${s.dot} ${i <= view.stageIndex ? s.dotOn : ""} ${i === view.stageIndex ? s.dotNow : ""}`} />
          ))}
        </span>
        <span className={s.footRow}>
          <span className={s.footCopy}>
            <span className={s.stage}>
              Stage {view.stageIndex + 1} of 8 · {view.stageLabel}
            </span>
            {view.nextTitle ? (
              <span className={s.next} title={view.nextTitle}>
                {view.nextTitle}
              </span>
            ) : null}
            {view.dueText ? <span className={`${s.due} ${view.dueLate ? s.dueLate : ""}`}>{view.dueText}</span> : null}
          </span>
          {view.ownerInitials ? (
            <span className={s.owner} title={view.ownerName ? `Owner: ${view.ownerName}` : "Owner"}>
              {view.ownerInitials}
            </span>
          ) : (
            <span className={s.ownerEmpty} title="No owner yet" />
          )}
        </span>
      </span>
      {view.busy ? <span className={s.busy}>Moving…</span> : null}
    </Link>
  );
}
