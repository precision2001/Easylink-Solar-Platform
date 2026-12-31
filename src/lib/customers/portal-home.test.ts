import { describe, expect, it } from "vitest";
import { currentStep, daylight, homePlace, homeSteps, roofAt, type HomeStep } from "./portal-home";
import type { CustomerDesign } from "./designs";

const design = (over: Partial<CustomerDesign> = {}): CustomerDesign => ({
  id: "d", userId: "u", title: "Mine", status: "DRAFT", createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z", ...over,
});
const steps = (labels: string[], at: number): HomeStep[] =>
  labels.map((label, i) => ({ key: String(i), label, completedAt: null, state: i < at ? "completed" : i === at ? "current" : "upcoming" }));

describe("homePlace", () => {
  it("prefers the roof pin and draws the saved panels", () => {
    const solarDesign = { pinLat: -33.9, pinLng: 151.1, panelDimensions: { heightM: 1.76, widthM: 1.13 }, generatedPanels: [{ center: { lat: -33.9, lng: 151.1 }, orientation: "PORTRAIT", segmentIndex: 0, yearlyEnergyDcKwh: 1 }, { center: {}, orientation: "PORTRAIT" }] };
    const p = homePlace([design({ address: "1 Test St", latitude: -30, longitude: 150, wizardData: { solarDesign, customer: { mapLat: -31, mapLng: 150 } } })]);
    expect(p.pin).toEqual({ lat: -33.9, lng: 151.1 });
    expect(p.panels).toHaveLength(1);
    const [a, , c] = p.panels[0];
    expect(Math.abs(a.lat - c.lat) * 111320).toBeCloseTo(1.76, 1);
  });
  it("falls back to the design's columns, then to the address alone", () => {
    expect(homePlace([design({ latitude: -30, longitude: 150 })]).pin).toEqual({ lat: -30, lng: 150 });
    expect(homePlace([], " 2 Test St ")).toEqual({ pin: null, address: "2 Test St", panels: [] });
    expect(homePlace([design({ latitude: 0, longitude: 0 })]).pin).toBeNull();
    expect(homePlace([])).toEqual({ pin: null, address: null, panels: [] });
  });
});

describe("steps", () => {
  it("shows the buying journey until a project exists", () => {
    expect(currentStep(homeSteps(null, { design: false, choice: false }))).toBe(0);
    expect(currentStep(homeSteps([], { design: true, choice: true }))).toBe(2);
  });
  it("moves the roof from bare to plan to installed", () => {
    const s = steps(["Enquiry", "Site inspection", "Design ready", "Installation booked", "Installation", "Switched on"], 2);
    expect([0, 1, 2, 3, 4, 5].map((i) => roofAt(s, i))).toEqual(["empty", "empty", "plan", "plan", "installed", "installed"]);
  });
  it("a finished job stays on the last step", () => {
    expect(currentStep([{ key: "a", label: "A", completedAt: null, state: "completed" }, { key: "b", label: "B", completedAt: null, state: "completed" }])).toBe(1);
    expect(currentStep([])).toBe(0);
  });
});

it("daylight is full at noon and gone at night", () => {
  expect(daylight(13)).toBe(1);
  expect(daylight(23)).toBe(0);
  expect(daylight(3)).toBe(0);
});
