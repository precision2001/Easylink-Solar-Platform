"use client";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";

import { SingleScrollBar } from "@/components/ui/SingleScrolllBar";
import { DesignerBillPanel } from "./DesignerBillPanel";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  type DesignBillPeriod,
  existingSystemKw,
  isBatteryOnly,
  mergeProposalData,
  selectDesignProposal,
} from "@/lib/store/designProposalSlice";
import {
  BATTERY_CURVE_SIZES_KWH,
  DAILY_SUPPLY_CHARGE,
  GRID_RATE_PER_KWH,
  MONTH_LABELS,
  SOLAR_YIELD_KWH_PER_KW_YEAR,
  DEFAULT_EV_BATTERY_KWH,
  evReadyBatteryKwh,
  futureReadyBatteryKwh,
  findBatteryKnee,
  resolveSystemKw,
  simulateYear,
  type BatteryMode,
} from "@/lib/designs/energySimulation";

type IconName =
  | "zap"
  | "trendingUp"
  | "leaf"
  | "home"
  | "arrowUpRight"
  | "receipt"
  | "piggyBank"
  | "barChart"
  | "battery";

const ICON_PATHS: Record<IconName, React.ReactNode> = {
  zap: <path d="M13 2 3 14h7l-1 8 10-12h-7l1-8Z" />,
  trendingUp: (
    <>
      <path d="m3 17 6-6 4 4 8-8" />
      <path d="M15 7h6v6" />
    </>
  ),
  leaf: (
    <>
      <path d="M11 20A7 7 0 0 1 4 13V5a1 1 0 0 1 1-1h8a7 7 0 0 1 7 7v1a8 8 0 0 1-8 8Z" />
      <path d="M4 15s4-1 7-4" />
    </>
  ),
  home: (
    <>
      <path d="m3 11 9-8 9 8" />
      <path d="M5 10v10h14V10" />
    </>
  ),
  arrowUpRight: (
    <>
      <path d="M7 17 17 7" />
      <path d="M9 7h8v8" />
    </>
  ),
  receipt: (
    <>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2Z" />
      <path d="M9 8h6M9 12h6" />
    </>
  ),
  piggyBank: (
    <>
      <path d="M11 5a6 6 0 0 1 6 6v1l2 1.5V16h-2v2H9v-1a5 5 0 0 1-3-4.58V10a5 5 0 0 1 5-5Z" />
      <circle cx="15" cy="10" r="0.6" fill="currentColor" />
      <path d="M6.5 9 5 8" />
    </>
  ),
  barChart: (
    <>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </>
  ),
  battery: (
    <>
      <rect x="2" y="7" width="18" height="10" rx="2" />
      <path d="M22 10v4" />
      <path d="M6 10v4M10 10v4" />
    </>
  ),
};

function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {ICON_PATHS[name]}
    </svg>
  );
}

function SectionHeading({
  icon,
  title,
  subtitle,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-design-next">
        <Icon name={icon} className="size-5 text-[#14181f]" />
      </span>
      <div className="min-w-0">
        <h3 className="dz-title text-[19px]">{title}</h3>
        {subtitle ? <p className="dz-note mt-0.5 font-source-sans text-[14px] leading-snug">{subtitle}</p> : null}
      </div>
    </div>
  );
}

/** The answer to the whole step: how much of the home runs without the grid. */
function GridFreeDial({ percent }: { percent: number | null }) {
  const R = 78;
  const length = 2 * Math.PI * R;
  const share = Math.min(100, Math.max(0, percent ?? 0)) / 100;
  return (
    <div className="relative mx-auto size-[168px] shrink-0">
      <svg viewBox="0 0 186 186" className="size-full -rotate-90" aria-hidden>
        <defs>
          <linearGradient id="dz-dial" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#F79009" />
            <stop offset="1" stopColor="#FDE047" />
          </linearGradient>
        </defs>
        <circle cx="93" cy="93" r={R} fill="none" stroke="rgba(142,190,255,0.16)" strokeWidth="15" />
        <circle cx="93" cy="93" r={R} fill="none" stroke="url(#dz-dial)" strokeWidth="15" strokeLinecap="round" strokeDasharray={`${length * share} ${length}`} className="transition-[stroke-dasharray] duration-700 motion-reduce:transition-none" />
      </svg>
      <p className="absolute inset-0 m-0 flex flex-col items-center justify-center text-center font-source-sans text-white">
        <strong className="text-[48px] font-black leading-none tabular-nums">{percent == null ? "—" : `${percent.toFixed(0)}%`}</strong>
        <span className="mt-1 text-[16px] font-semibold text-white/85">Grid-free</span>
      </p>
    </div>
  );
}

function EnergyBreakdownChart({ monthlySolarPct }: { monthlySolarPct: number[] }) {
  return (
    <div className="dz-panel dz-pad flex min-h-[340px] w-full flex-col">
      <SectionHeading icon="barChart" title="Electricity usage breakdown" subtitle="Share of each month's power that comes from your solar" />
      <div className="mt-3 flex min-h-0 flex-1 items-end gap-1.5 border-b border-white/25 px-1">
        {monthlySolarPct.map((solarShare, index) => (
          <div key={index} className="flex h-full flex-1 flex-col items-center justify-end">
            <div
              className="flex h-full w-full max-w-[30px] flex-col justify-end overflow-hidden rounded-t-[6px] bg-white/15"
              title={`${MONTH_LABELS[index]}: ${solarShare.toFixed(0)}% from solar`}
            >
              <div className="w-full rounded-t-[6px] bg-[linear-gradient(180deg,#FDE047,#F79009)]" style={{ height: `${solarShare}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-1.5 px-1 pt-1.5">
        {monthlySolarPct.map((_, index) => (
          <span key={index} className="flex-1 text-center font-source-sans text-[12px] text-white/80">
            {MONTH_LABELS[index]}
          </span>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-center gap-5 font-source-sans text-[14px] text-white/85">
        <span className="flex items-center gap-2">
          <span className="size-3 rounded-[3px] bg-design-next" /> From solar
        </span>
        <span className="flex items-center gap-2">
          <span className="size-3 rounded-[3px] bg-white/25" /> From grid
        </span>
      </div>
    </div>
  );
}

/** Battery size for the house's own usage today. */
const HOME_RED = "#FF7B7D";
/** Battery size that also charges an EV / covers future heavy loads. */
const EV_GREEN = "#3EDB8A";
/** Halfway between the two: room to grow (an EV later, a heat pump, a pool). */
const FUTURE_BLUE = "#6DB4FF";

/** SVG line chart: annual grid import against battery size, with the "knee" marked. */
function GridImportChart({
  importsBySize,
  currentBatteryKwh,
  currentImportKwh,
  recommendedKwh,
  evReadyKwh,
  futureReadyKwh,
}: {
  importsBySize: number[];
  currentBatteryKwh: number;
  currentImportKwh: number;
  /** Home-only size (red). */
  recommendedKwh: number;
  /** Home + full EV charge size (green). */
  evReadyKwh: number;
  /** Midpoint "Future Ready" size (blue). */
  futureReadyKwh: number;
}) {
  const w = 380;
  const h = 150;
  const padL = 34;
  const padB = 18;
  const padT = 34;
  const padR = 10;
  const maxKwh = BATTERY_CURVE_SIZES_KWH[BATTERY_CURVE_SIZES_KWH.length - 1];
  const maxImport = Math.max(...importsBySize, 1);

  const x = (kwh: number) => padL + (kwh / maxKwh) * (w - padL - padR);
  const y = (imp: number) => padT + (1 - imp / maxImport) * (h - padT - padB);

  const path = BATTERY_CURVE_SIZES_KWH.map(
    (k, i) => `${i === 0 ? "M" : "L"} ${x(k)} ${y(importsBySize[i])}`,
  ).join(" ");

  const kneeIdx = BATTERY_CURVE_SIZES_KWH.indexOf(recommendedKwh);
  const kneeX = x(recommendedKwh);
  const kneeY = y(importsBySize[kneeIdx] ?? 0);
  const evIdx = BATTERY_CURVE_SIZES_KWH.indexOf(evReadyKwh);
  const evX = x(evReadyKwh);
  const evY = y(importsBySize[evIdx] ?? 0);
  const frIdx = BATTERY_CURVE_SIZES_KWH.indexOf(futureReadyKwh);
  const frX = x(futureReadyKwh);
  const frY = y(importsBySize[frIdx] ?? 0);
  const curX = x(Math.min(currentBatteryKwh, maxKwh));
  const curY = y(currentImportKwh);

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="xMidYMid meet"
        className="block min-h-0 w-full flex-1"
      >
        {/* Horizontal gridlines for a more finished, dashboard feel. */}
        {[0.25, 0.5, 0.75].map((frac) => (
          <line
            key={frac}
            x1={padL}
            y1={padT + frac * (h - padT - padB)}
            x2={w - padR}
            y2={padT + frac * (h - padT - padB)}
            stroke="rgba(255,255,255,0.12)"
            strokeWidth={1}
          />
        ))}
        <line
          x1={padL}
          y1={h - padB}
          x2={w - padR}
          y2={h - padB}
          stroke="rgba(255,255,255,0.4)"
          strokeWidth={1}
        />
        <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="rgba(255,255,255,0.4)" strokeWidth={1} />

        <text x={padL} y={h - 5} fontSize={9} fill="#DCE8FA">
          0
        </text>
        <text x={w - padR} y={h - 5} fontSize={9} fill="#DCE8FA" textAnchor="end">
          {maxKwh} kWh
        </text>
        <text x={padL} y={14} fontSize={9} fill="#DCE8FA">
          {Math.round(maxImport / 1000)}k kWh/yr
        </text>

        <path d={path} fill="none" stroke="#7FE3FF" strokeWidth={2.4} strokeLinejoin="round" />

        {/* Band between the two sizes: the storage kept for the EV and future loads. */}
        <rect
          x={kneeX}
          y={padT}
          width={Math.max(0, evX - kneeX)}
          height={h - padT - padB}
          fill={EV_GREEN}
          opacity={0.08}
        />
        <line x1={kneeX} y1={padT} x2={kneeX} y2={h - padB} stroke={HOME_RED} strokeWidth={1} strokeDasharray="3 2" />
        <line x1={evX} y1={padT} x2={evX} y2={h - padB} stroke={EV_GREEN} strokeWidth={1} strokeDasharray="3 2" />
        <rect x={kneeX - 3.5} y={kneeY - 3.5} width={7} height={7} fill={HOME_RED} stroke="#fff" strokeWidth={1.2} />
        <line x1={frX} y1={padT} x2={frX} y2={h - padB} stroke={FUTURE_BLUE} strokeWidth={1} strokeDasharray="3 2" />
        <rect x={frX - 3.5} y={frY - 3.5} width={7} height={7} fill={FUTURE_BLUE} stroke="#fff" strokeWidth={1.2} />
        <rect x={evX - 3.5} y={evY - 3.5} width={7} height={7} fill={EV_GREEN} stroke="#fff" strokeWidth={1.2} />
        <text x={evX + 3} y={padT + 8} fontSize={7.5} fill={EV_GREEN} fontWeight={700}>
          EV
        </text>
        <circle cx={curX} cy={curY} r={4} fill="#FDE047" stroke="#0A1838" strokeWidth={1.4} />
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 font-source-sans text-[13px] text-white/85">
        <span className="flex items-center gap-1">
          <span className="size-2.5" style={{ background: HOME_RED }} />
          Home only: {recommendedKwh} kWh
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2.5" style={{ background: FUTURE_BLUE }} />
          Future Ready: {futureReadyKwh} kWh
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2.5" style={{ background: EV_GREEN }} />
          Home + full EV charge: {evReadyKwh} kWh
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2.5 rounded-full bg-design-next" />
          Your setting: {currentBatteryKwh} kWh
        </span>
      </div>
    </div>
  );
}

function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <div className="dz-card min-w-0 flex-1 px-4 py-3 font-source-sans">
      <p className="m-0 text-[14px] text-white/85">{label}</p>
      <p className="m-0 text-[28px] font-extrabold leading-tight tabular-nums text-design-next">{value}</p>
    </div>
  );
}

function ValuePanel({
  icon,
  label,
  kwh,
  dollar,
  dollarClassName,
  breakdown,
}: {
  icon: IconName;
  label: string;
  kwh?: string;
  dollar: string;
  dollarClassName?: string;
  /** The workings, shown on hover, focus or tap. */
  breakdown?: string[];
}) {
  const hasWorkings = Boolean(breakdown && breakdown.length > 0);
  return (
    <div
      tabIndex={hasWorkings ? 0 : undefined}
      className="dz-card group relative min-w-0 px-3.5 py-3 font-source-sans outline-none focus-visible:ring-2 focus-visible:ring-[#7fe3ff]"
    >
      <p className="m-0 flex items-center gap-1.5 text-[14px] leading-tight text-white/85">
        <Icon name={icon} className="size-4 shrink-0 text-design-next" />
        {label}
        {hasWorkings ? <span aria-hidden className="text-white/60">ⓘ</span> : null}
      </p>
      <p className={`m-0 mt-1 whitespace-nowrap text-[24px] font-extrabold leading-tight tabular-nums ${dollarClassName ?? "text-white"}`}>{dollar}</p>
      <p className="m-0 text-[13px] leading-snug text-white/75">{kwh ?? "\u00a0"}</p>
      {hasWorkings ? (
        <div className="pointer-events-none absolute right-0 top-full z-30 mt-1 hidden w-max max-w-[290px] flex-col gap-1 rounded-[12px] border border-white/25 bg-[#0a1838] px-3 py-2.5 text-[14px] leading-snug text-white shadow-lg group-hover:flex group-focus:flex">
          {breakdown!.map((line, i) => (
            <span key={i}>{line}</span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export type DesignsEnergyStepValue = {
  currentBill: string;
  monthlySavings: string;
  newBill: string;
  yearlySavings: string;
  payback: string;
  billPeriod: DesignBillPeriod;
};

/**
 * Monthly bill slider range ($/mo). The top end is what the period selector
 * multiplies up to the advertised caps: $10k/month, $30k/quarter, $120k/year.
 * The slider works in dollars (not a 0-100 percent) so a notch is $1 rather
 * than ~$99 across this range.
 */
const BILL_MONTHLY_MIN = 0;
const BILL_MONTHLY_MAX = 10000;

/** Used only when a design has no saved bill yet: every period starts at $0 for the customer to enter. */
const BILL_MONTHLY_DEFAULT = 0;

function periodMultiplier(period: DesignBillPeriod): number {
  switch (period) {
    case "month":
      return 1;
    case "quarter":
      return 3;
    case "year":
      return 12;
    default:
      return 3;
  }
}

function parseBillPeriod(raw: unknown): DesignBillPeriod {
  if (raw === "month" || raw === "quarter" || raw === "year") {
    return raw;
  }
  return "quarter";
}

function parseMoneyToNumber(raw: string): number | null {
  const cleaned = raw.replace(/[^0-9.-]/g, "");
  if (!cleaned) return null;
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? n : null;
}

function formatAud(n: number): string {
  return `$${Math.round(n).toLocaleString("en-AU")}`;
}

function clampMonthlyBill(monthly: number): number {
  return Math.min(BILL_MONTHLY_MAX, Math.max(BILL_MONTHLY_MIN, monthly));
}

function deriveEnergyValues(
  currentMonthly: number,
  billPeriod: DesignBillPeriod,
): DesignsEnergyStepValue {
  // Savings, the new bill and payback come from the hourly model on the
  // proposal step. Writing a fixed share of the bill here used to stick
  // when pricing failed.
  return {
    currentBill: formatAud(currentMonthly),
    newBill: "",
    monthlySavings: "",
    yearlySavings: "",
    payback: "",
    billPeriod,
  };
}

export type DesignsEnergyStepHandle = {
  getValues: () => DesignsEnergyStepValue;
  /** Asks once for a missing power bill; true when it did, so Next waits for one more press. */
  askForBill: () => boolean;
};

function EnergyBillInput({
  billPeriod,
  onBillPeriodChange,
  currentMonthlyAmount,
  onMonthlyAmountChange,
  gridRatePerKwh,
  onGridRateChange,
  supplyPhase,
  onSupplyPhaseChange,
  inputRef,
  invalid,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  /** Next was pressed with no bill: points the field at the reminder. */
  invalid: boolean;
  /** The home's supply (optional): 1 single phase, 3 three phase, undefined not said. */
  supplyPhase?: 1 | 3;
  onSupplyPhaseChange: (phase: 1 | 3 | undefined) => void;
  billPeriod: DesignBillPeriod;
  onBillPeriodChange: (period: DesignBillPeriod) => void;
  /** Slider basis: normalized monthly AUD (Redux `currentBill` / projections use this). */
  currentMonthlyAmount: number;
  onMonthlyAmountChange: (monthly: number) => void;
  gridRatePerKwh: number;
  onGridRateChange: (rate: number) => void;
}) {
  const [editingRate, setEditingRate] = useState(false);
  const [rateDraft, setRateDraft] = useState("");

  const commitRateDraft = () => {
    const parsed = Number.parseFloat(rateDraft);
    if (Number.isFinite(parsed) && parsed > 0) {
      onGridRateChange(Math.round(parsed * 100000) / 100000);
    }
    setEditingRate(false);
  };
  const displayAmount = Math.round(
    currentMonthlyAmount * periodMultiplier(billPeriod),
  );
  const [draftAmount, setDraftAmount] = useState<string | null>(null);

  const inputValue = draftAmount ?? displayAmount.toLocaleString("en-AU");

  const commitPeriodAmount = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      onMonthlyAmountChange(BILL_MONTHLY_MIN);
      return;
    }

    const periodAmount = Number.parseInt(digits, 10);
    const monthly = Math.round(periodAmount / periodMultiplier(billPeriod));
    onMonthlyAmountChange(clampMonthlyBill(monthly));
  };

  return (
    <div className="w-full">
      <div className="flex items-center gap-2.5">
        <div className="relative h-14 min-w-0 flex-1 rounded-[14px] border-2 border-design-next bg-white pl-8 pr-3">
          <input
            ref={inputRef}
            type="text"
            inputMode="numeric"
            value={inputValue}
            aria-invalid={invalid || undefined}
            aria-describedby={currentMonthlyAmount > 0 ? undefined : "energy-bill-reminder"}
            onFocus={() => setDraftAmount(displayAmount > 0 ? String(displayAmount) : "")}
            onChange={(event) => {
              setDraftAmount(event.target.value.replace(/\D/g, ""));
            }}
            onBlur={() => {
              if (draftAmount !== null) {
                commitPeriodAmount(draftAmount);
              }
              setDraftAmount(null);
            }}
            aria-label="Energy bill amount"
            className="size-full bg-transparent font-source-sans text-[24px] font-bold tracking-[0.0703px] text-[#101828] outline-none"
          />
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-source-sans text-[22px] font-bold text-[#475467]">
            $
          </span>
        </div>
        <select
          value={billPeriod}
          onChange={(e) => {
            setDraftAmount(null);
            onBillPeriodChange(parseBillPeriod(e.target.value));
          }}
          aria-label="Bill amount period"
          className="h-14 w-[122px] shrink-0 cursor-pointer appearance-none rounded-[14px] border border-[#E5E7EB] bg-white pl-3 pr-8 font-source-sans text-[16px] font-semibold tracking-[-0.2px] text-[#101828] outline-none focus-visible:ring-2 focus-visible:ring-design-accent-cyan"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23111828' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")",
            backgroundRepeat: "no-repeat",
            backgroundPosition: "right 10px center",
          }}
        >
          <option value="month">Month</option>
          <option value="quarter">Quarter</option>
          <option value="year">Year</option>
        </select>
      </div>

      {currentMonthlyAmount > 0 ? null : (
        <p
          id="energy-bill-reminder"
          role={invalid ? "alert" : undefined}
          className={`m-0 mt-2.5 rounded-[12px] px-3 py-2 font-source-sans text-[14px] leading-[1.4] ${
            invalid ? "border border-design-next bg-design-next font-semibold text-[#14181f]" : "border border-design-next/50 bg-design-next/10 text-white"
          }`}
        >
          {invalid
            ? "Add your power bill to see your full savings. Without it, we only count the solar power you sell to the grid. A rough amount is fine, or press Next again to go on without it."
            : "Add your power bill to see your full savings. A rough amount is fine."}
        </p>
      )}

      <div className="mt-3 flex flex-col items-end gap-3">
        <div className="flex w-full items-center justify-between gap-2">
          <SupplyPhaseSwitch value={supplyPhase} onChange={onSupplyPhaseChange} />
        </div>
        <SingleScrollBar
          value={currentMonthlyAmount}
          onChange={(monthly) => {
            setDraftAmount(null);
            onMonthlyAmountChange(clampMonthlyBill(monthly));
          }}
          min={BILL_MONTHLY_MIN}
          max={BILL_MONTHLY_MAX}
          ariaLabel="Energy bill rate"
        />

        {editingRate ? (
          <div className="inline-flex h-9 items-center gap-[6px] rounded-full border border-white/60 px-[13px]">
            <input
              type="number"
              step="0.00001"
              min="0.00001"
              autoFocus
              value={rateDraft}
              onChange={(e) => setRateDraft(e.target.value)}
              onBlur={commitRateDraft}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitRateDraft();
                if (e.key === "Escape") setEditingRate(false);
              }}
              aria-label="Grid electricity rate in dollars per kWh"
              className="w-[70px] bg-transparent text-right font-source-sans text-[14px] font-normal text-white outline-none"
            />
            <span className="font-source-sans text-[14px] font-normal text-white">
              $ per kWh
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setRateDraft(String(gridRatePerKwh));
              setEditingRate(true);
            }}
            className="inline-flex h-9 items-center gap-[8px] rounded-full border border-white/60 px-[14px] transition hover:border-white"
          >
            <span className="font-source-sans text-[15px] text-white">
              {gridRatePerKwh}$ per kWh
            </span>
            <span className="text-[12px] text-white">✎</span>
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Optional: is the home single or three phase? Two-way switch; pressing the
 * chosen side again clears it ("not sure"). Feeds the pricing engine
 * (proposal, PDF) so inverters suit the home's supply.
 */
function SupplyPhaseSwitch({ value, onChange }: { value?: 1 | 3; onChange: (phase: 1 | 3 | undefined) => void }) {
  const option = (phase: 1 | 3, label: string) => {
    const on = value === phase;
    return (
      <button
        type="button"
        role="radio"
        aria-checked={on}
        onClick={() => onChange(on ? undefined : phase)}
        className={`h-9 rounded-full px-3 font-source-sans text-[14px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-design-accent-cyan ${
          on ? "bg-design-next text-[#14181f]" : "text-white/85 hover:text-white"
        }`}
      >
        {label}
      </button>
    );
  };
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <span className="font-source-sans text-[15px] font-semibold text-white">
        Home supply <span className="font-normal text-white/75">(optional)</span>
      </span>
      <div role="radiogroup" aria-label="Home power supply" className="inline-flex rounded-full border border-white/25 bg-black/25 p-[3px]">
        {option(1, "Single phase")}
        {option(3, "Three phase")}
      </div>
    </div>
  );
}

const BATTERY_MODE_NOTES: Record<BatteryMode, string> = {
  "self-consumption":
    "Battery only discharges to cover household load. Uncaptured solar exports at the flat 5c/kWh feed-in rate.",
  export:
    "Battery holds charge back from the near-zero midday window and sells it during the 4-7pm peak, after household load is covered first.",
};

type ValuePeriod = "day" | "week" | "fortnight" | "month" | "year";
const VALUE_PERIOD_DAYS: Record<ValuePeriod, number> = {
  day: 1,
  week: 7,
  fortnight: 14,
  month: 30.44,
  year: 365,
};
const VALUE_PERIOD_LABELS: Record<ValuePeriod, string> = {
  day: "Avg day",
  week: "Avg week",
  fortnight: "Avg fortnight",
  month: "Avg month",
  year: "Year",
};

export const DesignsEnergyStepContent = forwardRef<
  DesignsEnergyStepHandle,
  object
>(function DesignsEnergyStepContent(_, ref) {
  const proposal = useAppSelector(selectDesignProposal);
  const dispatch = useAppDispatch();

  const [currentMonthly, setCurrentMonthly] = useState(() =>
    clampMonthlyBill(
      parseMoneyToNumber(proposal.pricing.currentBill) ?? BILL_MONTHLY_DEFAULT,
    ),
  );

  const [billPeriod, setBillPeriod] = useState<DesignBillPeriod>(() =>
    parseBillPeriod(proposal.pricing.billPeriod),
  );

  const [valuePeriod, setValuePeriod] = useState<ValuePeriod>("year");

  const billInputRef = useRef<HTMLInputElement>(null);
  const [billAsked, setBillAsked] = useState(false);

  const gridRatePerKwh = proposal.pricing.gridRatePerKwh ?? GRID_RATE_PER_KWH;

  // Battery for existing solar: the existing array is the solar, read straight
  // from the design so it can't be lost between steps (2 Dec 2026).
  const existing = proposal.existingSystem;
  const batteryOnly = isBatteryOnly(existing);
  const systemKw = useMemo(
    () =>
      batteryOnly && existingSystemKw(existing) > 0
        ? existingSystemKw(existing)
        : resolveSystemKw(proposal.summary.systemSize, proposal.summary.totalPanels),
    [batteryOnly, existing, proposal.summary.systemSize, proposal.summary.totalPanels],
  );
  /** No solar size reached this step: show why instead of $0 figures. */
  const noSolar = !(systemKw > 0);
  const inverterCount = Math.max(1, Math.ceil(systemKw / 50));

  const annualConsumptionKwh = useMemo(() => {
    const annualUsageCharge = Math.max(
      0,
      currentMonthly * 12 - DAILY_SUPPLY_CHARGE * 365,
    );
    return annualUsageCharge / gridRatePerKwh;
  }, [currentMonthly, gridRatePerKwh]);

  const annualGenerationKwh = systemKw * SOLAR_YIELD_KWH_PER_KW_YEAR;

  const batteryMode: BatteryMode = proposal.equipment.batteryMode ?? "self-consumption";
  // Existing panels start at their real age (year installed) until the slider is moved.
  const existingAge =
    batteryOnly && existing?.yearInstalled ? Math.max(0, new Date().getFullYear() - existing.yearInstalled) : 0;
  const systemAgeYears = proposal.equipment.systemAgeYears ?? existingAge;
  const batteryKwh = proposal.equipment.batteryCapacityKwh;

  // Seed the battery slider with the recommended size once, the first time
  // this design has no saved value — later bill/roof changes intentionally
  // don't re-seed it, so a manual choice always sticks.
  const seededRef = useRef(false);
  useEffect(() => {
    // The bill starts at $0: wait for the customer's bill before recommending a battery.
    if (seededRef.current || batteryKwh !== undefined || currentMonthly <= 0) return;
    seededRef.current = true;
    const knee = findBatteryKnee(annualConsumptionKwh, annualGenerationKwh);
    dispatch(
      mergeProposalData({
        equipment: { batteryCapacityKwh: knee.recommendedKwh },
      }),
    );
    // Seeds the recommended size once, on the first real bill; later changes are manual.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentMonthly]);

  const effectiveBatteryKwh = batteryKwh ?? 0;

  const knee = useMemo(
    () => findBatteryKnee(annualConsumptionKwh, annualGenerationKwh),
    [annualConsumptionKwh, annualGenerationKwh],
  );

  const sim = useMemo(
    () =>
      simulateYear(
        annualConsumptionKwh,
        annualGenerationKwh,
        effectiveBatteryKwh,
        batteryMode,
        systemAgeYears,
        gridRatePerKwh,
      ),
    [
      annualConsumptionKwh,
      annualGenerationKwh,
      effectiveBatteryKwh,
      batteryMode,
      systemAgeYears,
      gridRatePerKwh,
    ],
  );

  const bestCase = useMemo(
    () =>
      simulateYear(
        annualConsumptionKwh,
        annualGenerationKwh,
        500,
        batteryMode,
        systemAgeYears,
        gridRatePerKwh,
      ),
    [annualConsumptionKwh, annualGenerationKwh, batteryMode, systemAgeYears, gridRatePerKwh],
  );

  const independencePct =
    annualConsumptionKwh > 0
      ? Math.max(0, 100 - (sim.annualGridImportKwh / annualConsumptionKwh) * 100)
      : 0;
  const genuineFloorPct =
    annualConsumptionKwh > 0
      ? (bestCase.annualGridImportKwh / annualConsumptionKwh) * 100
      : 0;

  const panelRetentionPct = Math.pow(1 - 0.005, systemAgeYears) * 100;
  const batteryRetentionPct = Math.pow(Math.pow(0.7, 1 / 10), systemAgeYears) * 100;

  const energyValues = useMemo(
    () => deriveEnergyValues(currentMonthly, billPeriod),
    [currentMonthly, billPeriod],
  );

  useImperativeHandle(
    ref,
    () => ({
      getValues: () => energyValues,
      askForBill: () => {
        if (currentMonthly > 0 || billAsked) return false;
        setBillAsked(true);
        billInputRef.current?.scrollIntoView({ block: "center" });
        billInputRef.current?.focus({ preventScroll: true });
        return true;
      },
    }),
    [energyValues, currentMonthly, billAsked],
  );

  // Consumption & solar value card, for the selected period.
  const periodFraction = VALUE_PERIOD_DAYS[valuePeriod] / 365;
  const periodDays = VALUE_PERIOD_DAYS[valuePeriod];
  const consumptionKwhPeriod = annualConsumptionKwh * periodFraction;
  const exportKwhPeriod = sim.annualExportKwh * periodFraction;
  const roofExportKwhPeriod = (sim.annualExportKwh - sim.annualBatteryExportKwh) * periodFraction;
  const batterySoldKwhPeriod = sim.annualBatteryExportKwh * periodFraction;
  const directUseKwhPeriod = sim.annualDirectUseKwh * periodFraction;
  const chargeAcKwhPeriod = sim.annualChargeAcKwh * periodFraction;
  const gridUsedKwhPeriod = sim.annualGridImportKwh * periodFraction;
  // Same dollars as the annual tiles: the simulation's export income (flat
  // feed-in, or the export-optimized hourly prices) and avoided grid cost.
  const exportIncomePeriod = sim.exportIncomeAud * periodFraction;
  const avoidedCostPeriod = sim.avoidedCostAud * periodFraction;
  const gridImportCostPeriod = gridUsedKwhPeriod * gridRatePerKwh;
  const supplyChargePeriod = DAILY_SUPPLY_CHARGE * periodDays;
  const billCostPeriod = supplyChargePeriod + gridImportCostPeriod - exportIncomePeriod;
  const netPeriod = avoidedCostPeriod + exportIncomePeriod;

  const evBatteryKwh = proposal.equipment.evBatteryKwh ?? DEFAULT_EV_BATTERY_KWH;
  const evReadyKwh = evReadyBatteryKwh(knee.recommendedKwh, evBatteryKwh);
  const sliderMax = BATTERY_CURVE_SIZES_KWH[BATTERY_CURVE_SIZES_KWH.length - 1];
  const homeApplied = batteryKwh === knee.recommendedKwh;
  const evApplied = batteryKwh === evReadyKwh;
  const futureReadyKwh = futureReadyBatteryKwh(knee.recommendedKwh, evReadyKwh);
  const futureApplied = batteryKwh === futureReadyKwh && !homeApplied && !evApplied;
  const setBattery = (kwh: number) =>
    dispatch(mergeProposalData({ equipment: { batteryCapacityKwh: Math.round(kwh) } }));

  return (
    <div className="relative z-10 dz-page dz-body flex h-full flex-1 flex-col lg:min-h-0">
      <div className="grid w-full grid-cols-1 dz-gap lg:h-full lg:min-h-0 lg:grid-cols-[minmax(350px,400px)_minmax(0,1fr)]">
        {/* ── What the customer sets ── */}
        <div className="dz-panel dz-pad dz-rise dz-scroll flex w-full min-w-0 flex-col gap-4 lg:overflow-y-auto">
          <section aria-labelledby="energy-bill">
            <h2 id="energy-bill" className="dz-title mb-2.5 text-[22px]">Your power bill today</h2>
            <EnergyBillInput
              inputRef={billInputRef}
              invalid={billAsked && currentMonthly <= 0}
              billPeriod={billPeriod}
              onBillPeriodChange={setBillPeriod}
              currentMonthlyAmount={currentMonthly}
              onMonthlyAmountChange={setCurrentMonthly}
              gridRatePerKwh={gridRatePerKwh}
              onGridRateChange={(rate) => dispatch(mergeProposalData({ pricing: { gridRatePerKwh: rate } }))}
              supplyPhase={proposal.customer.supplyPhase}
              onSupplyPhaseChange={(phase) => dispatch(mergeProposalData({ customer: { supplyPhase: phase } }))}
            />
            <DesignerBillPanel
              saved={proposal.pricing.powerBill}
              onApply={(bill) => {
                // Bill total over its days gives the monthly bill; the peak rate is the grid rate.
                if (bill.totalAmount && bill.billDays) {
                  setCurrentMonthly(clampMonthlyBill(Math.round((bill.totalAmount / bill.billDays) * 30.42)));
                }
                dispatch(
                  mergeProposalData({
                    pricing: {
                      powerBill: bill,
                      ...(bill.peakRate ? { gridRatePerKwh: Math.round(bill.peakRate * 10) / 1000 } : {}),
                    },
                  }),
                );
              }}
            />
          </section>

          <section aria-labelledby="energy-battery" className="border-t border-white/15 pt-4">
            <div className="flex items-end justify-between gap-3">
              <h2 id="energy-battery" className="dz-title text-[22px]">Battery size</h2>
              <p className="dz-value m-0 whitespace-nowrap px-3 py-1 font-source-sans text-[20px]">{effectiveBatteryKwh} kWh</p>
            </div>
            <div className="mt-3">
              <SingleScrollBar value={effectiveBatteryKwh} onChange={setBattery} min={0} max={sliderMax} ariaLabel="Battery capacity in kWh" />
            </div>
            {/* Suggested sizes: this house today, room to grow, and a full car charge as well. */}
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[
                { kwh: knee.recommendedKwh, color: HOME_RED, label: "Home only", applied: homeApplied },
                { kwh: futureReadyKwh, color: FUTURE_BLUE, label: "Future ready", applied: futureApplied && !homeApplied },
                { kwh: evReadyKwh, color: EV_GREEN, label: "Home + car", applied: evApplied && !homeApplied && !futureApplied },
              ].map((m) => (
                <button
                  key={m.label}
                  type="button"
                  onClick={() => setBattery(m.kwh)}
                  aria-pressed={m.applied}
                  aria-label={`Set battery to ${m.label} size, ${m.kwh} kWh`}
                  className={`dz-card min-w-0 px-2 py-2 text-center font-source-sans transition hover:border-white/60 focus-visible:outline-3 focus-visible:outline-[#7fe3ff] ${m.applied ? "!border-design-next !bg-design-next/15" : ""}`}
                >
                  <span className="block text-[19px] font-extrabold leading-tight text-white">{m.kwh} kWh</span>
                  <span className="mt-0.5 flex items-center justify-center gap-1.5 text-[13px] leading-tight text-white/85">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: m.color }} />
                    {m.label}
                  </span>
                </button>
              ))}
            </div>
            <label className="dz-note mt-2.5 flex items-center gap-2 font-source-sans text-[14px]">
              Your car&apos;s battery
              <input
                type="number"
                min={10}
                max={150}
                step={1}
                value={evBatteryKwh}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v) && v > 0) {
                    dispatch(mergeProposalData({ equipment: { evBatteryKwh: Math.min(150, Math.round(v)) } }));
                  }
                }}
                aria-label="Car battery size in kWh"
                className="h-9 w-[68px] rounded-[10px] border border-white/40 bg-black/25 px-2 text-center text-[16px] text-white outline-none focus:border-design-next"
              />
              kWh
            </label>

            <div className="mt-4 grid grid-cols-2 gap-1 rounded-[14px] border border-white/20 bg-black/25 p-1">
              {(["self-consumption", "export"] as BatteryMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={batteryMode === mode}
                  onClick={() => dispatch(mergeProposalData({ equipment: { batteryMode: mode } }))}
                  className={`min-h-11 rounded-[11px] px-2 font-source-sans text-[15px] font-semibold transition focus-visible:outline-3 focus-visible:outline-[#7fe3ff] ${batteryMode === mode ? "bg-design-next text-[#14181f]" : "text-white hover:bg-white/10"}`}
                >
                  {mode === "self-consumption" ? "Power my home" : "Sell at peak"}
                </button>
              ))}
            </div>
            <p className="dz-note mt-2 font-source-sans text-[14px] leading-[1.4]">{BATTERY_MODE_NOTES[batteryMode]}</p>
          </section>

          <section aria-labelledby="energy-age" className="border-t border-white/15 pt-4">
            <div className="flex items-center justify-between gap-3">
              <h2 id="energy-age" className="dz-title text-[18px]">See it as it ages</h2>
              <span className="font-source-sans text-[16px] font-semibold text-design-next">{systemAgeYears === 0 ? "New" : `Year ${systemAgeYears}`}</span>
            </div>
            <div className="mt-2.5">
              <SingleScrollBar
                value={systemAgeYears}
                onChange={(v) => dispatch(mergeProposalData({ equipment: { systemAgeYears: Math.round(v) } }))}
                min={0}
                max={25}
                ariaLabel="System age in years"
              />
            </div>
            {systemAgeYears > 0 ? (
              <p className="dz-note mt-2 font-source-sans text-[14px] leading-[1.4]">
                At year {systemAgeYears}: panels at {panelRetentionPct.toFixed(0)}% output, battery at {batteryRetentionPct.toFixed(0)}% capacity.
              </p>
            ) : null}
          </section>
        </div>

        {/* ── What it gives them ── */}
        <div className="dz-scroll-out min-w-0 lg:min-h-0">
        <div className="dz-scroll lg:h-full lg:overflow-y-auto">
        <div className="flex min-w-0 flex-col dz-gap lg:min-h-full">
          <div className="grid shrink-0 dz-gap xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
            <div className="dz-panel dz-pad dz-rise flex flex-col gap-4 sm:flex-row sm:items-center">
              <GridFreeDial percent={noSolar ? null : independencePct} />
              <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                <StatTile value={noSolar ? "—" : formatAud(sim.avoidedCostAud)} label="Avoided cost / year" />
                <StatTile value={noSolar ? "—" : formatAud(sim.exportIncomeAud)} label="Export income / year" />
                <p className="dz-note m-0 font-source-sans text-[14px] leading-snug">
                  {proposal.summary.totalPanels || "—"} panels · {systemKw.toFixed(1)} kW · {inverterCount} inverter{inverterCount > 1 ? "s" : ""}. Your full roof is used, whatever your bill.
                </p>
              </div>
            </div>

            <div className="dz-panel dz-pad dz-rise flex flex-col">
              <SectionHeading icon="receipt" title="Consumption & solar value" subtitle="Averages across the year, not one calendar month" />
              <div role="tablist" aria-label="Period" className="mt-3 grid grid-cols-5 gap-1 rounded-[14px] border border-white/20 bg-black/25 p-1">
                {(Object.keys(VALUE_PERIOD_LABELS) as ValuePeriod[]).map((p) => {
                  const on = valuePeriod === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => setValuePeriod(p)}
                      className={`min-h-10 rounded-[11px] px-0.5 font-source-sans text-[14px] font-semibold transition focus-visible:outline-3 focus-visible:outline-[#7fe3ff] ${on ? "bg-design-next text-[#14181f]" : "text-white hover:bg-white/10"}`}
                    >
                      {VALUE_PERIOD_LABELS[p]}
                    </button>
                  );
                })}
              </div>
              <div className="mt-auto grid grid-cols-2 gap-2 pt-3">
                <ValuePanel
                  icon="home"
                  label="House consumption"
                  kwh={`${consumptionKwhPeriod.toLocaleString(undefined, { maximumFractionDigits: 1 })} kWh`}
                  dollar={formatAud(consumptionKwhPeriod * gridRatePerKwh)}
                />
                <ValuePanel
                  icon="arrowUpRight"
                  label="Export to grid"
                  kwh={`${exportKwhPeriod.toLocaleString(undefined, { maximumFractionDigits: 1 })} kWh`}
                  dollar={formatAud(exportIncomePeriod)}
                />
                <ValuePanel
                  icon="receipt"
                  label="New power bill"
                  dollar={billCostPeriod >= 0 ? formatAud(billCostPeriod) : `${formatAud(Math.abs(billCostPeriod))} credit`}
                  dollarClassName={billCostPeriod < 0 ? "text-[#5EEAA0]" : "text-white"}
                  breakdown={[
                    `Supply charge ${formatAud(supplyChargePeriod)}`,
                    `+ Grid usage ${formatAud(gridImportCostPeriod)}`,
                    `− Export credit ${formatAud(exportIncomePeriod)}`,
                  ]}
                />
                <ValuePanel
                  icon="piggyBank"
                  label="Solar net profit"
                  dollar={`${netPeriod >= 0 ? "+" : "−"}${formatAud(Math.abs(netPeriod))}`}
                  dollarClassName={netPeriod >= 0 ? "text-[#5EEAA0]" : "text-[#FFB547]"}
                  breakdown={[
                    `Generated ${(sim.annualGeneratedKwh * periodFraction).toFixed(1)} kWh`,
                    `→ Daytime use ${directUseKwhPeriod.toFixed(1)} kWh`,
                    `→ Into the battery ${chargeAcKwhPeriod.toFixed(1)} kWh`,
                    `→ Exported ${roofExportKwhPeriod.toFixed(1)} kWh (+${formatAud(exportIncomePeriod)})`,
                    ...(batterySoldKwhPeriod > 0.05 ? [`→ Battery sold ${batterySoldKwhPeriod.toFixed(1)} kWh (in the export credit)`] : []),
                    `Saved ${formatAud(avoidedCostPeriod)} on power not bought`,
                  ]}
                />
              </div>
            </div>
          </div>

          {noSolar ? (
            <p role="alert" className="m-0 shrink-0 rounded-[16px] border border-amber-300 bg-amber-50 px-4 py-3 font-source-sans text-[16px] leading-[1.4] text-amber-900">
              {batteryOnly
                ? "No size for your existing solar yet. Go Back to the roof step and enter how many panels you have and their watts (Existing system tab)."
                : "No solar size came through from the roof step. Go Back, wait for the panels to appear on the roof (or enter the number of panels), then press Next."}
            </p>
          ) : annualConsumptionKwh > 0 && independencePct < 99 ? (
            <p className="dz-panel dz-note m-0 shrink-0 px-[var(--dz-pad)] py-3 font-source-sans text-[15px] leading-[1.45]">
              {genuineFloorPct < 1
                ? `${(100 - independencePct).toFixed(0)}% still draws from the grid at this battery size, but generation covers usage every month, so $0 grid is reachable with more storage.`
                : `${(100 - independencePct).toFixed(0)}% still draws from the grid, and about ${genuineFloorPct.toFixed(0)}% is unavoidable even with a very large battery: some months' generation falls short of that month's usage.`}
            </p>
          ) : null}

          <div className="grid min-h-0 flex-1 dz-gap xl:grid-cols-2">
            <div className="dz-panel dz-pad flex min-h-[340px] flex-col">
              <SectionHeading icon="battery" title="Grid import vs. battery size" subtitle="Where a bigger battery stops helping" />
              <div className="mt-2 min-h-0 flex-1">
                <GridImportChart
                  importsBySize={knee.importsBySize}
                  currentBatteryKwh={effectiveBatteryKwh}
                  currentImportKwh={sim.annualGridImportKwh}
                  recommendedKwh={knee.recommendedKwh}
                  evReadyKwh={evReadyKwh}
                  futureReadyKwh={futureReadyKwh}
                />
              </div>
            </div>
            <EnergyBreakdownChart monthlySolarPct={sim.monthly.map((m) => m.solarPct)} />
          </div>
        </div>
        </div>
        </div>
      </div>
    </div>
  );
});
