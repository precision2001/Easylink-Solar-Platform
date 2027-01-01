import { describe, expect, it } from "vitest";
import { batteryText, hasBattery, type DesignOptionCard } from "./design-options";

const card = (p: Partial<DesignOptionCard>) => ({ key: "standard", isCustom: false, ...p }) as DesignOptionCard;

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
