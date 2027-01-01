import { describe, expect, it } from "vitest";
import { batteryText, currentTitle, hasBattery, type DesignOptionCard } from "./design-options";

const card = (p: Partial<DesignOptionCard>) => ({ key: "standard", isCustom: false, ...p }) as DesignOptionCard;

describe("currentTitle", () => {
  it("replaces an old size at the end of a saved name, and nothing else", () => {
    expect(currentTitle("Custom design — 59.4 kW", 64.125)).toBe("Custom design — 64.1 kW");
    expect(currentTitle("6.6 kW for Mum", 10)).toBe("6.6 kW for Mum");
    expect(currentTitle("Custom design — 59.4 kW", 0)).toBe("Custom design — 59.4 kW");
  });
});

describe("battery on a system card", () => {
  it("shows the size when the server sends one", () => {
    expect(batteryText(card({ batteryKwh: 13.5 }))).toBe("13.5 kWh");
  });
  it("never says none for the battery package", () => {
    expect(hasBattery(card({ key: "battery" }))).toBe(true);
    expect(batteryText(card({ key: "battery" }))).toBe("Included, size in your quote");
  });
  it("says none only for packages without one", () => {
    expect(batteryText(card({}))).toBe("None, can add later");
    expect(batteryText(card({ key: "custom", isCustom: true }))).toBe("See My design");
    expect(batteryText(card({ key: "custom", isCustom: true, batteryKwh: 0 }))).toBe("None, can add later");
  });
});
