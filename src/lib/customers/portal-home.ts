import { panelCorners } from "@/lib/roof-design/geometry";
import { pickPrimaryDesign } from "@/lib/customers/customer-design-view";
import type { CustomerDesign } from "@/lib/customers/designs";
import type { DesignProposalState } from "@/lib/store/designProposalSlice";

/**
 * What the portal's 3D home shows, worked out from the customer's own records:
 * where their home is, the panels drawn on their roof, and how far along the
 * job is. No figures are made up here; with no record there is nothing to show.
 */

type LatLng = { lat: number; lng: number };

export type HomePlace = {
  /** The customer's pin. Null: look the address up. */
  pin: LatLng | null;
  address: string | null;
  /** Each panel's four corners, from the saved roof layout. */
  panels: LatLng[][];
};

/** Google's usual module, used when an older design has no saved size. */
const PANEL_SIZE = { heightM: 1.879, widthM: 1.045 };
/** Enough for any home; keeps a phone from drawing a commercial roof. */
const MAX_PANELS = 150;

const pinOf = (lat: unknown, lng: unknown): LatLng | null =>
  typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat !== 0 || lng !== 0)
    ? { lat, lng }
    : null;

export function homePlace(designs: CustomerDesign[], accountAddress?: string | null): HomePlace {
  const design = pickPrimaryDesign(designs);
  const wizard = (design?.wizardData ?? null) as Partial<DesignProposalState> | null;
  const roof = wizard?.solarDesign;
  const pin =
    pinOf(roof?.pinLat, roof?.pinLng) ?? pinOf(wizard?.customer?.mapLat, wizard?.customer?.mapLng) ?? pinOf(design?.latitude, design?.longitude);
  const panels = pin
    ? (roof?.generatedPanels ?? [])
        .filter((p) => pinOf(p?.center?.lat, p?.center?.lng))
        .slice(0, MAX_PANELS)
        .map((p) => panelCorners(p, roof?.panelDimensions ?? PANEL_SIZE))
    : [];
  return { pin, address: design?.address?.trim() || accountAddress?.trim() || null, panels };
}

export type HomeStep = { key: string; label: string; state: "completed" | "current" | "upcoming"; hint?: string; completedAt: string | null };
export type RoofLook = "empty" | "plan" | "installed";

/** Steps before EasyLink has opened a project for the customer. */
const BEFORE_PROJECT = ["Design my system", "Choose an option", "Advisor call", "Site visit", "Installation", "Switch on"];

export function homeSteps(milestones: HomeStep[] | null | undefined, has: { design: boolean; choice: boolean }): HomeStep[] {
  if (milestones?.length) return milestones;
  const reached = has.choice ? 2 : has.design ? 1 : 0;
  return BEFORE_PROJECT.map((label, i) => ({ key: `pre-${i}`, label, completedAt: null, state: i < reached ? "completed" : i === reached ? "current" : "upcoming" }));
}

export function currentStep(steps: HomeStep[]): number {
  const now = steps.findIndex((s) => s.state === "current");
  if (now >= 0) return now;
  return steps.length && steps.every((s) => s.state === "completed") ? steps.length - 1 : 0;
}

const isInstall = (label: string) => /\binstall(ation|ing|ed)?\b/i.test(label) && !/book|schedul|date|plan|ready|before|deposit/i.test(label);
const isAfter = (label: string) => /switch|live|commission|handover|energi[sz]ed|complete/i.test(label);

/** What the roof looks like at a step: bare, the plan, or the panels up. */
export function roofAt(steps: HomeStep[], index: number): RoofLook {
  const install = steps.findIndex((s) => isInstall(s.label));
  const from = install >= 0 ? install : steps.findIndex((s) => isAfter(s.label));
  if (from >= 0 && index >= from) return "installed";
  const design = steps.findIndex((s) => /design|proposal|quote|choose/i.test(s.label));
  return index >= Math.max(0, design) ? "plan" : "empty";
}

/** Daylight (0 to 1) at an hour of a Sydney summer day, for the energy pages. */
export function daylight(hour: number): number {
  const s = (a: number, b: number) => {
    const x = Math.max(0, Math.min(1, (hour - a) / (b - a)));
    return x * x * (3 - 2 * x);
  };
  return s(5.4, 7.3) * (1 - s(18.7, 20.4));
}
