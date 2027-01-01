import { describe, expect, it } from "vitest";
import { designPath } from "./design-path";
import type { CustomerDesign } from "./designs";

const base = { id: "D", userId: "U", title: "T", status: "DRAFT", createdAt: "", updatedAt: "", panelCount: 135, products: [
  { id: "1", quantity: 135, totalPrice: 1, product: { id: "p", name: "Trina TSM-475NEG9RH.28", category: "Solar Panel", wattage: 475, price: 1 } },
] } as unknown as CustomerDesign;

describe("designPath", () => {
  it("lights what the design has and names what it doesn't", () => {
    const path = designPath(base);
    expect(path.map((p) => p.in)).toEqual([true, false, false, true, false, false]);
    expect(path[0].size).toBe("64.1 kW");
    expect(path[2].title).toBe("No battery in this design");
    expect(path[2].facts).toEqual([]);
  });
});
