/**
 * Drill-through: any figure in the portals can be opened to the records it was
 * worked out from, then record by record back to the root. Pages call
 * `openDrill` (usually through <DrillFigure>); the panel itself is DrillLayer
 * in the root layout.
 */

export type DrillTab = { label: string; kind: string; ids: string[] };

export type DrillFigureStart = {
  type: "figure";
  title: string;
  value: string;
  formula: string;
  tabs: DrillTab[];
  /** Level 1: the parts a figure is made of (e.g. revenue − costs). */
  parts?: { label: string; cents: number }[];
  missing?: string;
};

export type DrillRecordStart = { type: "record"; kind: string; id: string; label?: string };
export type DrillStart = DrillFigureStart | DrillRecordStart;

export type DrillField = { label: string; value: string | number | null; money?: boolean; date?: boolean };
export type DrillLink = { kind: string; id: string; label: string; sub?: string | null; cents?: number | null; at?: string | null };
export type DrillGroup = { label: string; items: DrillLink[]; totalCents?: number; more?: number };
export type DrillNode = {
  kind: string;
  id: string;
  title: string;
  subtitle?: string | null;
  fields: DrillField[];
  groups: DrillGroup[];
  up: DrillLink[];
  audit?: { at: string; action: string; by: string | null; summary: string }[];
  text?: { label: string; body: string } | null;
  note?: string | null;
  root?: boolean;
};

/** Record kinds that open as their own level. */
export const OPENABLE = new Set([
  "lead", "quote", "payment", "payout", "rcti", "call", "document", "kit-order", "site-signoff", "commissioning", "handover",
  "submission", "journey", "campaign", "installer-campaign", "partner-site", "org", "user", "portal", "invoice",
]);

export const DRILL_EVENT = "easylink:drill";

export function openDrill(start: DrillStart, from?: HTMLElement | null) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(DRILL_EVENT, { detail: { start, from: from ?? null } }));
}

/** API prefix for the portal the page is in. */
export function drillApi(path: string): string | null {
  if (path.startsWith("/master")) return "/api/admin/drill";
  if (path.startsWith("/installers")) return "/api/installers/drill";
  if (path.startsWith("/customers")) return "/api/customers/drill";
  return null;
}

export const fmtMoney = (cents: number | null | undefined) =>
  cents == null ? "—" : `${cents < 0 ? "−" : ""}$${Math.abs(Math.round(cents / 100)).toLocaleString("en-AU")}`;

export const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString("en-AU", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Australia/Sydney" });
};
