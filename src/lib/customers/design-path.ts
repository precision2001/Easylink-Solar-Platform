import type { CustomerDesign, CustomerDesignProduct } from "@/lib/customers/designs";
import { batteryCapacityKwh, inverterRatedKw, numberSpec, productLabel, productsByCategory, productType, systemSizeKwFrom } from "@/lib/designs/product-specs";

/** The steps power takes through a home, and which of them this design has. Nothing missing is guessed. */
export type PathKey = "panels" | "inverter" | "battery" | "home" | "ev" | "heatpump";
export type PathStep = {
  key: PathKey;
  name: string;
  /** In this design. */
  in: boolean;
  /** Under the icon. */
  short: string;
  title: string;
  text: string;
  facts: [string, string][];
  addAs: string;
  size?: string;
};

export function designPath(design: CustomerDesign): PathStep[] {
  const of = (category: string) => productsByCategory(design.products, category);
  const [panels, inverters, batteries, ev, heat] = ["panel", "inverter", "battery", "ev charger", "heat pump"].map(of);
  const kw = systemSizeKwFrom(panels[0], design.panelCount);
  const names = (list: CustomerDesignProduct[]) => list.map((i) => `${i.quantity > 1 ? `${i.quantity} × ` : ""}${productLabel(i) ?? "Model to confirm"}`).join(", ");
  const facts = (rows: [string, string | number | undefined | null][]) => rows.filter((r) => r[1] !== undefined && r[1] !== null && r[1] !== "").map(([k, v]) => [k, String(v)] as [string, string]);
  const step = (key: PathKey, name: string, addAs: string, list: CustomerDesignProduct[], what: string, missing: string, rows: [string, string | number | undefined | null][], short?: string): PathStep => ({
    key, name, addAs, in: list.length > 0, short: list.length ? short ?? names(list) : "Not in this design", title: list.length ? names(list) : `No ${name.toLowerCase()} in this design`, text: list.length ? what : missing, facts: list.length ? facts(rows) : [],
  });
  const count = design.panelCount ?? undefined;
  const batteryKwh = batteryCapacityKwh(batteries[0]);
  const inverterKw = inverterRatedKw(inverters[0]);
  const litres = heat[0] ? numberSpec(heat[0].product, "capacityL") : undefined;

  const first: PathStep = {
    key: "panels", name: "Solar panels", addAs: "panels", in: panels.length > 0 || Boolean(count), short: count ? `${count} panels` : "Not in this design",
    title: panels[0] ? productLabel(panels[0]) ?? "Panel model to confirm" : count ? "Panel model to confirm" : "No panels in this design",
    text: "They catch the sun and turn it into power. Everything else here follows from how many fit your roof.",
    facts: facts([["Panels", count], ["Each", panels[0]?.product?.wattage ? `${panels[0].product.wattage} W` : undefined], ["Together", kw ? `${kw.toFixed(1)} kW` : undefined]]),
    size: kw ? `${kw.toFixed(1)} kW` : undefined,
  };
  return [
    first,
    step("inverter", "Inverter", "an inverter", inverters, "It turns the panels' power into power your home can use.", "Every solar system needs one. We match it to your panels when we prepare your quote, or you can pick one now.",
      [["Type", productType(inverters[0])], ["Rated", inverterKw ? `${inverterKw} kW` : undefined]], inverterKw ? `${inverterKw} kW` : undefined),
    step("battery", "Battery", "a battery", batteries, "It keeps the day's spare sun for the evening.", "Your home would use solar by day and the grid at night. A battery can go in now or later.",
      [["Stores", batteryKwh ? `${batteryKwh} kWh` : undefined], ["Type", productType(batteries[0])]], batteryKwh ? `${batteryKwh} kWh` : undefined),
    { key: "home", name: "Your home", addAs: "", in: true, short: "Uses the power first", title: design.address?.trim() || "Your home", text: "Your home uses the solar first. What's left charges the battery if you have one, then goes to the grid.", facts: [] },
    step("ev", "EV charger", "an EV charger", ev, "It charges your car, from your own sun when it can.", "Add one if you drive, or plan to drive, an electric car.",
      [["Rated", inverterRatedKw(ev[0]) ? `${inverterRatedKw(ev[0])} kW` : undefined]]),
    step("heatpump", "Heat pump", "a heat pump", heat, "It heats your water using much less power than a normal electric system.", "Hot water is a big part of most power bills. A heat pump can run while the sun is up.",
      [["Holds", litres ? `${litres} L` : undefined]]),
  ];
}
