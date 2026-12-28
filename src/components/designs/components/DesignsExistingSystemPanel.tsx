"use client";

/**
 * "Existing system" on the roof step (Dec 2026): the customer already has
 * solar and wants a battery for it. A tick in the yellow roof card opens two
 * more tabs in the same card — the existing panels and inverter, and the
 * energy that carries forward — so no new solar design is needed.
 *
 * Styled with the roof card's own pieces: 56 px rows with a lemon edge,
 * Inter 14 px, #FDE047 value fields, the map's 33 px toggle buttons.
 */
import { useMemo, useState } from "react";
import { PANEL_DEGRADATION_PER_YEAR, SOLAR_YIELD_KWH_PER_KW_YEAR } from "@/lib/designs/energySimulation";
import { EXISTING_PANEL_W_ESTIMATE, type DetectedExistingArray } from "@/lib/designs/existingSystemDetect";
import { existingSystemKw, type DesignExistingSystem } from "@/lib/store/designProposalSlice";

export type ExistingCardTab = "roof" | "existing" | "energy";

/** The panel figures the roof image gives (count from the arrays' area, watts a typical estimate). */
export function fromRoofImage(d: DetectedExistingArray): Pick<DesignExistingSystem, "panelCount" | "panelW" | "panelWConfirmed" | "source" | "detected"> {
  return {
    panelCount: d.panelCount,
    panelW: EXISTING_PANEL_W_ESTIMATE,
    // The watts are a typical figure, not read from the image: the customer confirms them.
    panelWConfirmed: false,
    source: "roof-image",
    detected: { panelCount: d.panelCount, areaM2: d.areaM2, arrays: d.arrays, panelW: EXISTING_PANEL_W_ESTIMATE },
  };
}

/** A new existing system as the tick starts it: battery only, prefilled from the roof image when panels were seen. */
export function newExistingSystem(detected?: DetectedExistingArray | null): DesignExistingSystem {
  const base: DesignExistingSystem = {
    batteryOnly: true,
    panelCount: 0,
    panelW: 0,
    inverterBrand: "",
    inverterModel: "",
    inverterKwAc: 0,
    inverterType: "unsure",
    fitScheme: "standard",
    eveningShare: 0.6,
    source: "customer",
  };
  return detected ? { ...base, ...fromRoofImage(detected) } : base;
}

/** What is still missing before Next (battery only needs the array size). */
export function existingSystemProblem(x: DesignExistingSystem | null | undefined): string | null {
  if (!x) return null;
  if (!(x.panelCount > 0) || !(x.panelW > 0)) {
    return "Enter how many panels you already have and their size in watts (Existing System tab).";
  }
  if (x.panelWConfirmed === false) {
    return `Confirm the panel watts on the Existing System tab: ${x.panelW} W is an estimate. Check the label on a panel, your installer's paperwork or the inverter app.`;
  }
  return null;
}

/** Roof-step figures for the later steps when the design keeps the existing solar. */
export function existingSystemMetrics(x: DesignExistingSystem) {
  const kw = existingSystemKw(x);
  return {
    systemSize: `${+kw.toFixed(2)} kW`,
    totalPanels: String(x.panelCount),
    numberOfPanels: "0",
    // CO2 avoided by the existing array (about 0.7 kg per kWh on the NEM).
    co2Offset: `${((kw * SOLAR_YIELD_KWH_PER_KW_YEAR * 0.7) / 1000).toFixed(1)} tonnes/year`,
  };
}

const INVERTER_BRANDS = ["Fronius", "SMA", "Sungrow", "GoodWe", "SolarEdge", "Enphase", "Growatt", "Huawei", "FoxESS", "Sigenergy", "Other", "Not sure"];
const TYPES: { value: DesignExistingSystem["inverterType"]; label: string }[] = [
  { value: "string", label: "String" },
  { value: "hybrid", label: "Hybrid" },
  { value: "micro", label: "Microinverters" },
  { value: "unsure", label: "Not sure" },
];
const THIS_YEAR = new Date().getFullYear();

const FIELD =
  "h-[36px] w-full rounded-[6px] border-0 bg-[#FDE047] px-[10px] font-inter text-[14px] font-semibold tracking-[-0.1504px] text-ink shadow-[0px_0px_40px_0px_rgba(140,140,140,0.3)] outline-none focus-visible:ring-2 focus-visible:ring-[#2094F3]";
const LABEL = "flex min-w-0 flex-col gap-[3px] font-inter text-[12px] font-medium text-ink/75";
const BOX = "flex w-full flex-col gap-[10px] rounded-[10px] bg-white/80 px-[14px] py-[12px] text-ink";
const SEG_BTN = (on: boolean) =>
  `flex h-[33px] items-center justify-center gap-[6px] px-[11px] font-inter text-[12px] font-semibold tracking-[-0.1px] transition ${
    on ? "bg-white text-[#2094F3]" : "bg-white/60 text-[#333] hover:bg-white/80"
  }`;

/** Whole numbers from a text box; empty → 0. */
const num = (v: string) => {
  const n = Number.parseFloat(v.replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const show = (n: number) => (n > 0 ? String(n) : "");

export function ExistingSystemTick({
  value,
  onToggle,
  detected,
}: {
  value: DesignExistingSystem | null;
  onToggle: (on: boolean) => void;
  /** Existing panels seen on the roof image, if any. */
  detected?: DetectedExistingArray | null;
}) {
  const on = Boolean(value);
  const hint =
    !on && detected
      ? `We can see about ${detected.panelCount} panels on this roof: tick to use them`
      : "I already have solar panels on this roof";
  return (
    <label className="flex min-h-[56px] w-full shrink-0 cursor-pointer items-center justify-between gap-[10px] rounded-[12px] border border-[#8ecdff]/40 bg-white px-[12px] pl-[14px]">
      <span className="flex min-w-0 items-center gap-[12px]">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => onToggle(e.target.checked)}
          className="size-[22px] shrink-0 cursor-pointer accent-[#2094F3]"
          style={{ colorScheme: "light" }}
        />
        <span className="min-w-0">
          <span className="block font-source-sans text-[20px] font-bold leading-[1.1] text-ink">Existing System</span>
          <span className={`block truncate font-inter text-[12px] ${!on && detected ? "font-semibold text-[#1976D2]" : "text-ink/65"}`}>{hint}</span>
        </span>
      </span>
      <span className="shrink-0 rounded-[6px] bg-[#FDE047] px-[14px] py-[8px] font-inter text-[14px] font-semibold tracking-[-0.1504px] text-ink shadow-[0px_0px_40px_0px_rgba(140,140,140,0.3)]">
        {on ? (value?.batteryOnly ? "Battery only" : "Adding panels") : "No"}
      </span>
    </label>
  );
}

export function ExistingSystemTabs({
  tab,
  onChange,
  kw,
}: {
  tab: ExistingCardTab;
  onChange: (t: ExistingCardTab) => void;
  kw: number;
}) {
  const tabs: { id: ExistingCardTab; label: string }[] = [
    { id: "roof", label: "Roof" },
    { id: "existing", label: "Existing System" },
    { id: "energy", label: "Energy" },
  ];
  return (
    <div
      role="tablist"
      aria-label="Roof card sections"
      className="flex w-full overflow-hidden rounded-[6px] shadow-[0px_0px_40px_0px_rgba(140,140,140,0.3)]"
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        const i = tabs.findIndex((t) => t.id === tab) + (e.key === "ArrowRight" ? 1 : -1);
        onChange(tabs[(i + tabs.length) % tabs.length].id);
      }}
    >
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={tab === t.id}
          tabIndex={tab === t.id ? 0 : -1}
          onClick={() => onChange(t.id)}
          className={`${SEG_BTN(tab === t.id)} h-[36px] flex-1 text-[13px]`}
        >
          {t.label}
          {t.id === "energy" && kw > 0 ? (
            <span className="rounded-full bg-[#FDE047] px-[7px] text-[11px] text-ink">{+kw.toFixed(1)} kW</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

export function ExistingSystemForm({
  value,
  onChange,
  detected,
}: {
  value: DesignExistingSystem;
  onChange: (next: DesignExistingSystem) => void;
  /** Existing panels seen on the roof image now (the scan can finish after the tick). */
  detected?: DetectedExistingArray | null;
}) {
  const set = (patch: Partial<DesignExistingSystem>) => onChange({ ...value, ...patch });
  // Typing over a figure from the roof image makes it the customer's own.
  const setPanels = (patch: Pick<Partial<DesignExistingSystem>, "panelCount" | "panelW">) =>
    set({
      ...patch,
      ...(value.source === "roof-image" ? { source: "customer" as const } : {}),
      // Typing the watts is confirming them.
      ...(patch.panelW !== undefined && value.panelWConfirmed === false ? { panelWConfirmed: true } : {}),
    });
  const wattsToConfirm = value.panelWConfirmed === false && value.panelW > 0;
  const fromImage = value.source === "roof-image";
  const scan = detected ?? null;
  const differs = Boolean(scan && value.panelCount !== scan.panelCount);
  const kw = existingSystemKw(value);
  const [photoName, setPhotoName] = useState("");
  return (
    <div className="flex w-full flex-col gap-[10px]">
      <div className={BOX}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="m-0 font-inter text-[14px] font-semibold tracking-[-0.1504px]">What would you like?</h3>
          <div className="flex overflow-hidden rounded-[6px] shadow-[0px_0px_40px_0px_rgba(140,140,140,0.3)]" role="group" aria-label="What would you like?">
            <button type="button" aria-pressed={value.batteryOnly} onClick={() => set({ batteryOnly: true })} className={SEG_BTN(value.batteryOnly)}>
              Battery only
            </button>
            <button type="button" aria-pressed={!value.batteryOnly} onClick={() => set({ batteryOnly: false })} className={SEG_BTN(!value.batteryOnly)}>
              Battery + more panels
            </button>
          </div>
        </div>
        <p className="m-0 font-inter text-[12px] leading-[1.45] text-ink/70">
          {value.batteryOnly
            ? "Your panels stay as they are: no new solar design, and the battery is sized to the solar you already have."
            : "Your panels stay and the Roof tab designs more panels to add, with a battery."}
        </p>
      </div>

      <div className={BOX}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="m-0 font-inter text-[14px] font-semibold tracking-[-0.1504px]">Existing panels</h3>
          {fromImage ? (
            <span className="rounded-full border border-[#2094F3] bg-white px-[10px] py-[2px] font-inter text-[12px] font-semibold text-[#2094F3]">
              Found in the roof image: please check
            </span>
          ) : (
            <span className="font-inter text-[12px] text-ink/65">Check your system paperwork or the inverter screen</span>
          )}
        </div>
        {scan ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] bg-[#E0F2FE] px-[10px] py-[6px] font-inter text-[12px] text-[#0B2540]">
            <span>
              Roof scan: {scan.arrays > 1 ? `${scan.arrays} arrays, ` : ""}about {scan.areaM2} m² of panels ≈ {scan.panelCount} panels
              {fromImage ? ` (watts are a typical ${EXISTING_PANEL_W_ESTIMATE} W estimate)` : ""}.
            </span>
            {differs ? (
              <button
                type="button"
                onClick={() =>
                  set({
                    panelCount: scan.panelCount,
                    panelW: value.panelW || EXISTING_PANEL_W_ESTIMATE,
                    // Watts the customer already confirmed stay confirmed.
                    panelWConfirmed: value.panelW ? value.panelWConfirmed : false,
                    source: "roof-image",
                    detected: fromRoofImage(scan).detected,
                  })
                }
                className="h-[28px] rounded-[6px] bg-[#2094F3] px-[10px] font-semibold text-white"
              >
                Use {scan.panelCount} from the scan
              </button>
            ) : null}
          </div>
        ) : (
          <p className="m-0 font-inter text-[12px] text-ink/65">No existing panels seen in the roof image: enter them from your paperwork.</p>
        )}
        <div className="grid grid-cols-2 gap-x-[10px] gap-y-[8px] sm:grid-cols-3">
          <label className={LABEL}>
            Panels
            <input className={FIELD} inputMode="numeric" value={show(value.panelCount)} placeholder="e.g. 20" onChange={(e) => setPanels({ panelCount: Math.round(num(e.target.value)) })} />
          </label>
          <label className={LABEL}>
            <span className="flex flex-wrap items-center justify-between gap-x-1 gap-y-0.5">
              Panel Watts (Size)
              {wattsToConfirm ? <span className="whitespace-nowrap rounded-full bg-[#F59E0B] px-[6px] text-[10.5px] font-semibold text-white">Kindly Confirm</span> : null}
            </span>
            <input
              className={`${FIELD} ${wattsToConfirm ? "ring-2 ring-[#F59E0B]" : ""}`}
              inputMode="numeric"
              value={show(value.panelW)}
              placeholder="e.g. 330"
              aria-describedby={wattsToConfirm ? "existing-watts-confirm" : undefined}
              onChange={(e) => setPanels({ panelW: Math.round(num(e.target.value)) })}
            />
          </label>
          <div className={LABEL}>
            System size
            <div className="flex h-[36px] items-center rounded-[6px] bg-white px-[10px] font-inter text-[14px] font-semibold text-[#2094F3] shadow-[0px_0px_40px_0px_rgba(140,140,140,0.3)]">
              {kw > 0 ? `${+kw.toFixed(2)} kW` : "—"}
            </div>
          </div>
          <label className={LABEL}>
            Year installed
            <select className={FIELD} value={value.yearInstalled ?? ""} onChange={(e) => set({ yearInstalled: e.target.value ? Number(e.target.value) : undefined })} style={{ colorScheme: "light" }}>
              <option value="">Not sure</option>
              {Array.from({ length: 25 }, (_, i) => THIS_YEAR - i).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <label className={`${LABEL} col-span-1 sm:col-span-2`}>
            Panel brand
            <input className={FIELD} value={value.panelBrand ?? ""} placeholder="Optional" onChange={(e) => set({ panelBrand: e.target.value })} />
          </label>
        </div>
        {wattsToConfirm ? (
          <div id="existing-watts-confirm" role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#F59E0B] bg-[#FFFBEB] px-[10px] py-[6px] font-inter text-[12px] text-[#78350F]">
            <span>
              <b>Please confirm the panel watts.</b> {value.panelW} W is a typical estimate, not read from the image. Check the label on a panel,
              your installer&apos;s paperwork or the inverter app, then type the right figure.
            </span>
            <button
              type="button"
              onClick={() => set({ panelWConfirmed: true })}
              className="h-[28px] rounded-[6px] bg-[#F59E0B] px-[10px] font-semibold text-white"
            >
              {value.panelW} W is right
            </button>
          </div>
        ) : null}
      </div>

      <div className={BOX}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="m-0 font-inter text-[14px] font-semibold tracking-[-0.1504px]">Existing inverter</h3>
          <span className="font-inter text-[12px] text-ink/65">Decides how the battery connects</span>
        </div>
        <div className="grid grid-cols-2 gap-x-[10px] gap-y-[8px] sm:grid-cols-3">
          <label className={LABEL}>
            Brand
            <select
              className={FIELD}
              value={value.inverterBrand}
              style={{ colorScheme: "light" }}
              onChange={(e) => {
                const brand = e.target.value;
                set({ inverterBrand: brand, ...(brand === "Enphase" ? { inverterType: "micro" as const } : {}) });
              }}
            >
              <option value="">Choose…</option>
              {INVERTER_BRANDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>
          <label className={LABEL}>
            Model
            <input className={FIELD} value={value.inverterModel} placeholder="e.g. Primo 5.0-1" onChange={(e) => set({ inverterModel: e.target.value })} />
          </label>
          <label className={LABEL}>
            Size (kW AC)
            <input className={FIELD} inputMode="decimal" value={show(value.inverterKwAc)} placeholder="e.g. 5" onChange={(e) => set({ inverterKwAc: num(e.target.value) })} />
          </label>
          <label className={LABEL}>
            Type
            <select className={FIELD} value={value.inverterType} style={{ colorScheme: "light" }} onChange={(e) => set({ inverterType: e.target.value as DesignExistingSystem["inverterType"] })}>
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className={LABEL}>
            Export limit (kW)
            <input className={FIELD} inputMode="decimal" value={show(value.exportLimitKw ?? 0)} placeholder="If known" onChange={(e) => set({ exportLimitKw: num(e.target.value) || undefined })} />
          </label>
          <label className={LABEL}>
            Feed-in tariff
            <select className={FIELD} value={value.fitScheme} style={{ colorScheme: "light" }} onChange={(e) => set({ fitScheme: e.target.value as DesignExistingSystem["fitScheme"] })}>
              <option value="standard">Standard rate</option>
              <option value="premium">Old premium / gross</option>
              <option value="unsure">Not sure</option>
            </select>
          </label>
          <label className="relative col-span-2 flex h-[36px] cursor-pointer items-center justify-center gap-[6px] self-end rounded-[6px] border-[1.5px] border-dashed border-[#2094F3] bg-white font-inter text-[13px] font-semibold text-[#2094F3] sm:col-span-3">
            <input
              type="file"
              accept="image/*"
              className="absolute h-px w-px opacity-0"
              onChange={(e) => {
                const f = e.target.files?.[0];
                setPhotoName(f ? f.name : "");
                if (f) set({ source: "label-photo" });
              }}
            />
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 7h3l2-3h6l2 3h3v12H4z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
            {photoName ? `Photo added: ${photoName}` : "Add a photo of the inverter label (the installer checks it before the visit)"}
          </label>
        </div>
      </div>
    </div>
  );
}

/** What the existing solar carries into the energy and battery steps (a preview; the bill on the Energy step sets the battery). */
export function ExistingEnergyPreview({
  value,
  onChange,
  exportLimitKwPerPhase,
}: {
  value: DesignExistingSystem;
  onChange: (next: DesignExistingSystem) => void;
  exportLimitKwPerPhase: number;
}) {
  const [dailyUse, setDailyUse] = useState(20);
  const evening = value.eveningShare ?? 0.6;
  const kw = existingSystemKw(value);
  const age = value.yearInstalled ? Math.max(0, THIS_YEAR - value.yearInstalled) : 0;
  const r = useMemo(() => {
    const perDay = (kw * SOLAR_YIELD_KWH_PER_KW_YEAR) / 365 * Math.pow(1 - PANEL_DEGRADATION_PER_YEAR, age);
    const night = dailyUse * evening;
    const spare = Math.max(0, perDay - dailyUse * (1 - evening));
    const battery = Math.round(Math.min(night, spare) * 1.1 * 2) / 2;
    return { perDay, spare, battery };
  }, [kw, age, dailyUse, evening]);
  const inverter = [value.inverterBrand, value.inverterModel].filter(Boolean).join(" ") || "your inverter";
  const coupling =
    value.inverterType === "hybrid"
      ? `DC-coupled when the battery is on ${inverter}'s compatible list; otherwise it comes with its own inverter.`
      : value.inverterType === "unsure"
        ? "How the battery connects is confirmed from the label photo or at the site check."
        : `AC-coupled: ${value.inverterType === "micro" ? "your microinverters stay" : `${inverter} stays`}; the battery brings its own inverter.`;
  const combined = value.inverterType !== "hybrid" && value.inverterKwAc > 0 ? value.inverterKwAc + 5 : 0;

  return (
    <div className="flex w-full flex-col gap-[12px] rounded-[12px] bg-[linear-gradient(160deg,rgba(24,52,104,0.9),rgba(8,20,50,0.95))] px-[16px] py-[14px] font-inter text-[#FFF7D6] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),inset_0_0_0_1px_rgba(255,232,102,0.45),0_8px_24px_rgba(59,29,0,0.25)] backdrop-blur-[10px]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="m-0 text-[14px] font-semibold text-yellow-lemon">Carried into your energy step</h3>
        <span className="text-[12px] text-[#FDE68A]">{value.batteryOnly ? "no new solar design" : "plus the new panels"}</span>
      </div>
      <div className="flex flex-wrap items-center gap-x-[18px] gap-y-2 text-[13px] text-[#FDE68A]">
        <label className="flex flex-1 basis-[180px] items-center gap-2">
          Daily use
          <input
            inputMode="numeric"
            value={dailyUse}
            onChange={(e) => setDailyUse(Math.max(0, Math.round(num(e.target.value))))}
            className="h-[32px] w-[70px] rounded-[6px] border-0 bg-[#FDE047] px-2 text-[14px] font-semibold text-ink"
            aria-label="Daily power use in kWh"
          />
          kWh
        </label>
        <label className="flex flex-1 basis-[180px] items-center gap-2 whitespace-nowrap">
          After sunset <b className="text-white">{Math.round(evening * 100)}%</b>
          <input
            type="range"
            min={20}
            max={90}
            step={5}
            value={Math.round(evening * 100)}
            onChange={(e) => onChange({ ...value, eveningShare: Number(e.target.value) / 100 })}
            className="flex-1 accent-[#FDE047]"
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-[8px]">
        {[
          ["Existing solar", kw > 0 ? `${+kw.toFixed(1)} kW` : "—"],
          ["Solar per day", kw > 0 ? `${Math.round(r.perDay)} kWh` : "—"],
          ["Spare solar", kw > 0 ? `${Math.round(r.spare)} kWh` : "—"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-[10px] bg-white/[0.14] px-[12px] py-[8px] shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]">
            <span className="block text-[12px] text-[#FDE68A]">{k}</span>
            <b className="whitespace-nowrap text-[20px] text-white">{v}</b>
          </div>
        ))}
        <div className="rounded-[10px] bg-[linear-gradient(135deg,#86EFAC,#22C55E)] px-[12px] py-[8px] text-[#052E16] shadow-[0_0_20px_rgba(34,197,94,0.5)]">
          <span className="block text-[12px]">Battery to suit</span>
          <b className="whitespace-nowrap text-[20px]">{r.battery > 0 ? `${r.battery} kWh` : "—"}</b>
        </div>
      </div>
      <p className="m-0 text-[13px] leading-[1.4]">{coupling}</p>
      {combined > exportLimitKwPerPhase && value.phase !== 3 ? (
        <span className="self-start rounded-full bg-[#9F1239] px-[10px] py-[3px] text-[12px] text-white">
          About {combined} kW of inverters on single phase: over {exportLimitKwPerPhase} kW, an export limit or hybrid swap may be needed
        </span>
      ) : null}
      {value.fitScheme !== "standard" ? (
        <span className="self-start rounded-full bg-[#9F1239] px-[10px] py-[3px] text-[12px] text-white">
          {value.fitScheme === "premium" ? "Adding a battery may end an old premium feed-in tariff" : "We'll check the feed-in tariff before quoting"}
        </span>
      ) : null}
      <p className="m-0 text-[11px] text-[#FFF1C2]">
        A preview at {SOLAR_YIELD_KWH_PER_KW_YEAR.toLocaleString("en-AU")} kWh per kW a year and 0.5% a year panel ageing; your bill on the Energy step sets the battery size.
      </p>
    </div>
  );
}
