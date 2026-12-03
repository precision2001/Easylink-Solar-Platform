"use client";

import { useEffect, useId, useState } from "react";
import { QUOTE_FIELD } from "@/components/quotes/QuoteParts";
import {
  EMPTY_CATALOGUE,
  brandsOf,
  fetchBuilderCatalogue,
  modelsOf,
  type BuilderCatalogue,
  type BuilderProduct,
  type BuilderProductCategory,
} from "@/lib/designs/catalogue";
import type { QuoteProductPicks } from "@/lib/quotes";

/** One product row: brand, then model. Empty brand = keep the design's choice. */
export type ProductChoice = { brand: string; productId: string };
export type ProductsState = {
  panel: ProductChoice;
  panelCount: string;
  inverter: ProductChoice;
  /** "design": as in the design; "none": solar only; "pick": the battery below. */
  batteryMode: "design" | "none" | "pick";
  battery: ProductChoice;
  batteryQty: string;
};

const NONE: ProductChoice = { brand: "", productId: "" };
export const KEEP_DESIGN_PRODUCTS: ProductsState = {
  panel: NONE,
  panelCount: "",
  inverter: NONE,
  batteryMode: "design",
  battery: NONE,
  batteryQty: "1",
};

/** The picks to send, or a message for the person when something is half chosen. */
export function productPicks(s: ProductsState): QuoteProductPicks | string {
  const out: QuoteProductPicks = {};
  if (s.panel.brand && !s.panel.productId) return "Choose the panel model, or set the brand back to the design's.";
  if (s.panel.productId) out.panelId = s.panel.productId;
  if (s.panelCount.trim()) {
    const n = Number(s.panelCount);
    if (!Number.isInteger(n) || n < 1 || n > 500) return "Number of panels must be a whole number from 1 to 500.";
    out.panelCount = n;
  }
  if (s.inverter.brand && !s.inverter.productId) return "Choose the inverter model, or set the brand back to the design's.";
  if (s.inverter.productId) out.inverterId = s.inverter.productId;
  if (s.batteryMode === "none") out.noBattery = true;
  if (s.batteryMode === "pick") {
    if (!s.battery.productId) return "Choose the battery, or keep the design's battery.";
    const q = Number(s.batteryQty);
    if (!Number.isInteger(q) || q < 1 || q > 10) return "Number of batteries must be from 1 to 10.";
    out.batteryId = s.battery.productId;
    out.batteryQty = q;
  }
  return out;
}

function BrandModel({
  label,
  products,
  value,
  onChange,
  keepLabel,
  required = false,
}: {
  label: string;
  products: BuilderProduct[];
  value: ProductChoice;
  onChange: (v: ProductChoice) => void;
  keepLabel: string;
  required?: boolean;
}) {
  const uid = useId();
  const models = value.brand ? modelsOf(products, value.brand) : [];
  return (
    <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
      <label className="flex min-w-0 flex-col gap-1 text-[12.5px] font-semibold text-[#334155]" htmlFor={`${uid}-b`}>
        {label} brand
        <select
          id={`${uid}-b`}
          value={value.brand}
          onChange={(e) => onChange({ brand: e.target.value, productId: "" })}
          className={QUOTE_FIELD}
        >
          {required ? <option value="">Choose a brand</option> : <option value="">{keepLabel}</option>}
          {brandsOf(products).map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </label>
      <label className="flex min-w-0 flex-col gap-1 text-[12.5px] font-semibold text-[#334155]" htmlFor={`${uid}-m`}>
        {label} model
        <select
          id={`${uid}-m`}
          value={value.productId}
          disabled={!value.brand}
          onChange={(e) => onChange({ ...value, productId: e.target.value })}
          className={`${QUOTE_FIELD} disabled:bg-[#F8FAFC] disabled:text-[#94A3B8]`}
        >
          <option value="">{value.brand ? "Choose a model" : "—"}</option>
          {models.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.wattage ? ` (${p.wattage} W)` : ""}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

/**
 * New quote: pick other panels, inverter or battery than the design's
 * (owner, 4 Dec 2026). Anything left on "As in the design" keeps the
 * design's choice; the pricing engine prices what's picked from the price book.
 */
export function QuoteProductsPicker({ value, onChange }: { value: ProductsState; onChange: (v: ProductsState) => void }) {
  const uid = useId();
  const [catalogue, setCatalogue] = useState<BuilderCatalogue>(EMPTY_CATALOGUE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    fetchBuilderCatalogue()
      .then((c) => live && setCatalogue(c))
      .catch((e) => live && setError(e instanceof Error ? e.message : "Could not load products."))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, []);

  const list = (c: BuilderProductCategory) => catalogue[c] ?? [];
  const set = (patch: Partial<ProductsState>) => onChange({ ...value, ...patch });
  const batteryRadio = (mode: ProductsState["batteryMode"], text: string) => (
    <label
      className={`flex min-h-[40px] flex-1 cursor-pointer items-center justify-center rounded-[8px] px-3 text-center text-[13px] font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#2563EB] ${
        value.batteryMode === mode ? "bg-[#0B1A2E] text-white" : "text-[#334155] hover:bg-[#F1F5F9]"
      }`}
    >
      <input type="radio" name={`${uid}-batt`} checked={value.batteryMode === mode} onChange={() => set({ batteryMode: mode })} className="sr-only" />
      {text}
    </label>
  );

  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-3 rounded-[14px] border border-[#E3E8EF] bg-white p-4">
      <legend className="sr-only">Products</legend>
      <div aria-hidden="true" className="m-0 text-[13px] font-bold uppercase tracking-[0.08em] text-[#5B6B80]">
        Products
      </div>
      <p className="m-0 text-[12.5px] leading-snug text-[#5B6B80]">
        Leave a product on &ldquo;As in the design&rdquo; to keep it. Picked products are priced from the price book; the inverter is
        sized to suit unless you pick one.
      </p>
      {loading ? <p className="m-0 text-[13px] text-[#5B6B80]">Loading products…</p> : null}
      {error ? <p className="m-0 text-[13px] text-[#B91C1C]">{error} The quote can still use the design&rsquo;s products.</p> : null}

      {!loading && !error ? (
        <>
          <BrandModel
            label="Panel"
            products={list("Solar Panel")}
            value={value.panel}
            onChange={(panel) => set({ panel })}
            keepLabel="As in the design"
          />
          <label className="flex flex-col gap-1 text-[12.5px] font-semibold text-[#334155]">
            Number of panels
            <input
              inputMode="numeric"
              value={value.panelCount}
              onChange={(e) => set({ panelCount: e.target.value })}
              placeholder="As in the design"
              className={`${QUOTE_FIELD} max-w-[180px]`}
            />
          </label>

          <BrandModel
            label="Inverter"
            products={list("Inverter")}
            value={value.inverter}
            onChange={(inverter) => set({ inverter })}
            keepLabel="As in the design, or sized to suit"
          />

          <div className="flex flex-col gap-2">
            <span className="text-[12.5px] font-semibold text-[#334155]">Battery</span>
            <div role="radiogroup" aria-label="Battery" className="flex gap-1 rounded-[10px] border border-[#E3E8EF] bg-[#F8FAFC] p-1">
              {batteryRadio("design", "As in the design")}
              {batteryRadio("pick", "Pick a battery")}
              {batteryRadio("none", "No battery")}
            </div>
            {value.batteryMode === "pick" ? (
              <>
                <BrandModel
                  label="Battery"
                  products={list("Battery")}
                  value={value.battery}
                  onChange={(battery) => set({ battery })}
                  keepLabel=""
                  required
                />
                <label className="flex flex-col gap-1 text-[12.5px] font-semibold text-[#334155]">
                  Number of batteries
                  <input
                    inputMode="numeric"
                    value={value.batteryQty}
                    onChange={(e) => set({ batteryQty: e.target.value })}
                    className={`${QUOTE_FIELD} max-w-[120px]`}
                  />
                </label>
              </>
            ) : null}
          </div>
        </>
      ) : null}
    </fieldset>
  );
}
