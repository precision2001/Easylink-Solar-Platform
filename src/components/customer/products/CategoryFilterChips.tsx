"use client";

import type { SolarProductCategory } from "./types";

export type FilterValue = "all" | SolarProductCategory;

const OPTIONS: { value: FilterValue; label: string }[] = [
  { value: "all", label: "All" },
  { value: "panel", label: "Panels" },
  { value: "inverter", label: "Inverters" },
  { value: "battery", label: "Batteries" },
  { value: "ev-charger", label: "EV chargers" },
  { value: "heat-pump", label: "Heat pumps" },
  { value: "portable-power", label: "Portable power" },
];

type Props = {
  value: FilterValue;
  onChange: (next: FilterValue) => void;
};

export function CategoryFilterChips({ value, onChange }: Props) {
  return (
    <div
      className="hp-filters"
      role="group"
      aria-label="Filter by category"
    >
      {OPTIONS.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            aria-pressed={active}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
