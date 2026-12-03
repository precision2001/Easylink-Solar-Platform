import { describe, expect, it } from "vitest";
import { KEEP_DESIGN_PRODUCTS, productPicks } from "@/components/quotes/QuoteProductsPicker";

describe("New quote product picks", () => {
  it("sends nothing when every product stays as in the design", () => {
    expect(productPicks(KEEP_DESIGN_PRODUCTS)).toEqual({});
  });

  it("sends the picked panel, count, inverter and battery", () => {
    expect(
      productPicks({
        ...KEEP_DESIGN_PRODUCTS,
        panel: { brand: "Jinko", productId: "p1" },
        panelCount: "20",
        inverter: { brand: "GoodWe", productId: "i1" },
        batteryMode: "pick",
        battery: { brand: "Tesla", productId: "b1" },
        batteryQty: "2",
      }),
    ).toEqual({ panelId: "p1", panelCount: 20, inverterId: "i1", batteryId: "b1", batteryQty: 2 });
  });

  it("solar only", () => {
    expect(productPicks({ ...KEEP_DESIGN_PRODUCTS, batteryMode: "none" })).toEqual({ noBattery: true });
  });

  it("asks for the model when only a brand is chosen, and checks counts", () => {
    expect(productPicks({ ...KEEP_DESIGN_PRODUCTS, panel: { brand: "Jinko", productId: "" } })).toMatch(/panel model/);
    expect(productPicks({ ...KEEP_DESIGN_PRODUCTS, batteryMode: "pick" })).toMatch(/Choose the battery/);
    expect(productPicks({ ...KEEP_DESIGN_PRODUCTS, panelCount: "0" })).toMatch(/1 to 500/);
  });
});
