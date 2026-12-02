import { describe, expect, it } from "vitest";

import type { RoofObstruction } from "@/lib/roof-design";
import { ringAreaM2 } from "@/lib/roof-design/geometry";
import { EXISTING_PANEL_W_ESTIMATE, detectExistingArray } from "./existingSystemDetect";
import { existingSystemProblem, fromRoofImage, newExistingSystem } from "@/components/designs/components/DesignsExistingSystemPanel";

/** A rectangle w × h metres at Gledswood Hills (lat −34). */
function rect(w: number, h: number, dx = 0): { lat: number; lng: number }[] {
  const lat = -34.02;
  const lng = 150.75;
  const mLat = 1 / 111_320;
  const mLng = 1 / (111_320 * Math.cos((lat * Math.PI) / 180));
  const x0 = lng + dx * mLng;
  return [
    { lat, lng: x0 },
    { lat, lng: x0 + w * mLng },
    { lat: lat + h * mLat, lng: x0 + w * mLng },
    { lat: lat + h * mLat, lng: x0 },
  ];
}

const vent: RoofObstruction = { kind: "spot", ring: rect(0.6, 0.6), sizePx: 40 };

describe("existing panels from the roof scan", () => {
  it("finds nothing when the roof has no panel obstructions", () => {
    expect(detectExistingArray([vent])).toBeNull();
    expect(detectExistingArray([])).toBeNull();
    expect(detectExistingArray(undefined)).toBeNull();
  });

  it("counts panels from a photo-found array's measured area", () => {
    const array: RoofObstruction = { kind: "spot", ring: rect(10, 4), sizePx: 900, panels: true, areaM2: 35 };
    const d = detectExistingArray([vent, array])!;
    expect(d.arrays).toBe(1);
    expect(d.panelCount).toBe(20); // 35 m² / 1.75 m² per panel
    expect(d.areaM2).toBe(35);
    expect(d.rings).toHaveLength(1);
  });

  it("uses an AI outline's area, trimmed a little, and counts each array on its own", () => {
    const traced: RoofObstruction = { kind: "spot", ring: rect(7, 2), sizePx: 0, panels: true };
    const second: RoofObstruction = { kind: "spot", ring: rect(2, 2, 12), sizePx: 0, panels: true, areaM2: 3.4 };
    const d = detectExistingArray([traced, second])!;
    const tracedArea = ringAreaM2(rect(7, 2)) * 0.9; // ~12.6 m²
    expect(d.arrays).toBe(2);
    expect(d.panelCount).toBe(Math.round(tracedArea / 1.75) + 2);
  });

  it("ignores a patch smaller than one panel (skylight, hot-water collector)", () => {
    const small: RoofObstruction = { kind: "spot", ring: rect(1, 1), sizePx: 10, panels: true, areaM2: 0.9 };
    expect(detectExistingArray([small])).toBeNull();
  });

  it("prefills the Existing System tab from the scan, marked as from the roof image", () => {
    const d = detectExistingArray([{ kind: "spot", ring: rect(10, 4), sizePx: 900, panels: true, areaM2: 35 }])!;
    const x = newExistingSystem(d);
    expect(x.panelCount).toBe(20);
    expect(x.panelW).toBe(EXISTING_PANEL_W_ESTIMATE);
    expect(x.source).toBe("roof-image");
    expect(x.detected).toEqual({ panelCount: 20, areaM2: 35, arrays: 1, panelW: EXISTING_PANEL_W_ESTIMATE });
    expect(x.batteryOnly).toBe(true);
    expect(fromRoofImage(d).panelCount).toBe(20);
    // Without a scan the tab starts empty, for the customer to fill in.
    expect(newExistingSystem().panelCount).toBe(0);
    expect(newExistingSystem(null).source).toBe("customer");
  });

  it("asks the customer to confirm the estimated watts before Next", () => {
    const d = detectExistingArray([{ kind: "spot", ring: rect(10, 4), sizePx: 900, panels: true, areaM2: 35 }])!;
    const x = newExistingSystem(d);
    expect(x.panelWConfirmed).toBe(false);
    expect(existingSystemProblem(x)).toMatch(/Confirm the panel watts.*330 W is an estimate/);
    expect(existingSystemProblem({ ...x, panelWConfirmed: true })).toBeNull();
    // Entered by the customer from the start: nothing to confirm.
    expect(existingSystemProblem({ ...newExistingSystem(), panelCount: 20, panelW: 400 })).toBeNull();
  });
});
