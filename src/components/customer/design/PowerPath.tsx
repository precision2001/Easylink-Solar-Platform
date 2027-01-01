"use client";

import Link from "next/link";
import { useState } from "react";
import { PortalIcon } from "@/components/customer/portal/PortalIcon";
import { designPath, type PathKey } from "@/lib/customers/design-path";
import {
  buildPerformanceEstimates,
  designMapScreenshotUrl,
  designStatusLabel,
  formatDesignUpdatedAt,
} from "@/lib/customers/customer-design-view";
import { currentTitle } from "@/lib/customers/design-options";
import type { CustomerDesign } from "@/lib/customers/designs";
import { savingsFor, savingsFromBill } from "@/lib/power-bills/portalSavings";

const aud = (n: number) => new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 }).format(n);

const ART: Record<PathKey, React.ReactNode> = {
  panels: <><path d="M10 12h28l5 24H5z" /><path d="M8 24h32M17 12l-3 24M31 12l3 24M24 12v24" /></>,
  inverter: <><rect x="11" y="6" width="26" height="33" rx="5" /><path d="M17 15h14M17 27c2-5 4-5 7 0s5 5 7 0M19 39v4M29 39v4" /></>,
  battery: <><rect x="13" y="8" width="22" height="34" rx="4" /><path d="M20 8V5h8v3M13 19h22M13 30h22" /></>,
  home: <><path d="M6 23 24 8l18 15" /><path d="M11 20v20h26V20M20 40V29h8v11" /></>,
  ev: <><path d="M6 30v-6l5-9h22l6 8 4 2v5M6 30h37M6 30v5h37v-5" /><circle cx="14" cy="35" r="4" /><circle cx="35" cy="35" r="4" /></>,
  heatpump: <><rect x="6" y="13" width="36" height="24" rx="4" /><circle cx="19" cy="25" r="7.5" /><path d="M19 17.5v15M11.5 25h15M32 20h5M32 26h5" /></>,
};

/** The chosen design as one line of power, sun to home. Lit steps are in the design; the rest say they aren't, and can be added. */
export function PowerPath({
  design, canEdit, pdfBusy, onViewPdf, onDownloadPdf,
}: {
  design: CustomerDesign; canEdit: boolean; pdfBusy: boolean; onViewPdf: () => void; onDownloadPdf: () => void;
}) {
  const path = designPath(design);
  const [at, setAt] = useState<PathKey>("panels");
  const now = path.find((p) => p.key === at) ?? path[0];
  const figure = (label: string) => buildPerformanceEstimates(design).find((l) => l.label === label)?.value ?? "—";
  const size = path[0].size;
  const save = savingsFor(design);
  const photo = designMapScreenshotUrl(design);
  const edit = `/designs?designId=${encodeURIComponent(design.id)}`;
  const figs = [
    ["System size", size ?? "—"],
    ["Makes a year", figure("Annual Output")],
    [savingsFromBill(design) ? "Saves a year, on your bill" : "Saves a year, estimated", save > 0 ? aud(save) : "—"],
    [savingsFromBill(design) && design.billProfile?.paybackYears != null ? "Pays for itself in" : "Equipment pays for itself in", figure("Payback Period").replace("yrs", "years")],
  ];
  const site = [
    ["Roof area", design.roofArea ? `${Math.round(design.roofArea)} m²` : null],
    ["Sunlight a year", design.annualSunlight ? `${new Intl.NumberFormat("en-AU").format(Math.round(design.annualSunlight))} hours` : null],
    ["CO₂ avoided", figure("CO₂ Offset") === "—" ? null : figure("CO₂ Offset").replace("t/yr", "tonnes a year")],
    ["Last changed", formatDesignUpdatedAt(design.updatedAt)],
  ].filter((r): r is [string, string] => Boolean(r[1]));

  return (
    <section className="md-hero" aria-labelledby="md-title">
      <div className="md-top">
        <div>
          <h2 id="md-title" className="md-title">{currentTitle(design.title, parseFloat(size ?? ""))}</h2>
          <p className="md-sub">{designStatusLabel(design)}. {canEdit ? "You can still change anything here." : "It's approved, so message us if you'd like a change."}</p>
          <dl className="md-figs">{figs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <div className="md-acts">
            {canEdit ? <Link href={edit} className="md-btn gold"><PortalIcon name="edit" size={17} /> Change my design</Link> : null}
            <button type="button" className="md-btn" disabled={pdfBusy} onClick={onViewPdf}>View PDF</button>
            <button type="button" className="md-btn" disabled={pdfBusy} onClick={onDownloadPdf}><PortalIcon name="download" size={17} /> {pdfBusy ? "Preparing…" : "Download PDF"}</button>
          </div>
        </div>
        <div className="md-roof">
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo ?? "/3d/installation-types/v1/still_residential_day.webp"} alt={photo ? "Your roof from above with the planned panels" : "Example home with solar panels"} />
            <figcaption>{photo ? design.address || "Your roof" : "Example home"}</figcaption>
          </figure>
        </div>
      </div>

      <ul className="md-path" aria-label="From the sun to your home">
        {path.map((p) => (
          <li key={p.key}>
            <button type="button" className="md-node" data-in={p.in} aria-pressed={p.key === at} onClick={() => setAt(p.key)}>
              <i><svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{ART[p.key]}</svg></i>
              <b>{p.name}</b>
              <span>{p.short}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="md-info" aria-live="polite">
        <div>
          <h3>{now.title}</h3>
          <p>{now.text}</p>
          {now.facts.length ? <dl>{now.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : null}
        </div>
        {!now.in && canEdit ? <Link href={edit} className="md-btn navy">Add {now.addAs}</Link> : null}
      </div>
      <dl className="md-site">{site.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </section>
  );
}
