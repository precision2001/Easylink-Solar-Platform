/**
 * Existing solar on the roof, read from the roof engine's obstructions
 * (owner, 2 Dec 2026: "when an existing system is detected on the roof, the
 * Existing System panels should be scanned and prefilled with edit available").
 *
 * The engine already finds existing arrays — Opus outlines them, and on light
 * roofs `findExistingArrays` finds them in the photo too — and marks them
 * `panels: true` so new panels keep clear. Here their area becomes a panel
 * count the customer can correct.
 */
import type { RoofObstruction } from "@/lib/roof-design";
import { ringAreaM2 } from "@/lib/roof-design/geometry";

/** One panel with its share of the gaps between panels, m² (1.65 × 0.99 m modules, 2010s–2020). */
export const EXISTING_PANEL_M2 = 1.75;
/** Outlines from the AI (and padded photo hulls) run a little past the panels. */
const OUTLINE_SHRINK = 0.9;
/** The usual module size of the systems now getting batteries (installed ~2015–2021). */
export const EXISTING_PANEL_W_ESTIMATE = 330;
/** Smaller than one panel: a skylight or a solar hot-water collector, not an array. */
const MIN_ARRAY_M2 = 1.2;

export type DetectedExistingArray = {
  /** Arrays (separate groups of panels) seen on the roof. */
  arrays: number;
  /** Panels the arrays' area holds, rounded. */
  panelCount: number;
  /** Panel area seen, m². */
  areaM2: number;
  /** Outlines of the arrays, to show on the map. */
  rings: { lat: number; lng: number }[][];
};

/** Existing panels in the roof reading, or null when none are seen. */
export function detectExistingArray(obstructions: readonly RoofObstruction[] | null | undefined): DetectedExistingArray | null {
  const arrays = (obstructions ?? [])
    .filter((o) => o.panels && o.ring.length >= 3)
    .map((o) => ({ ring: o.ring, areaM2: o.areaM2 ?? ringAreaM2(o.ring) * OUTLINE_SHRINK }))
    .filter((a) => a.areaM2 >= MIN_ARRAY_M2);
  if (arrays.length === 0) return null;
  // Panels are counted per array: a part panel's area in one array is not a panel in another.
  const panelCount = arrays.reduce((n, a) => n + Math.max(1, Math.round(a.areaM2 / EXISTING_PANEL_M2)), 0);
  const areaM2 = arrays.reduce((s, a) => s + a.areaM2, 0);
  return { arrays: arrays.length, panelCount, areaM2: +areaM2.toFixed(1), rings: arrays.map((a) => a.ring) };
}
