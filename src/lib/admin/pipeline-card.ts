/**
 * Maps a live pipeline lead onto one of the six EasyLink project-type cards.
 * Figures come from the lead itself; missing values stay blank rather than
 * being filled with sample numbers.
 */

import {
  aud,
  compactAud,
  describeDue,
  LEAD_STAGES,
  LEAD_STAGE_LABEL,
  leadUrgency,
  suburbOf,
  type LeadStage,
  type PipelineLead,
} from "@/lib/admin/leads-pipeline";

export const PIPELINE_PROJECT_TYPES = [
  "residential",
  "apartments",
  "commercial",
  "farm",
  "battery",
  "solarBattery",
] as const;

export type PipelineProjectType = (typeof PIPELINE_PROJECT_TYPES)[number];

export const PIPELINE_PROJECT_LABEL: Record<PipelineProjectType, string> = {
  residential: "Residential Solar",
  apartments: "Apartment Complex Solar",
  commercial: "Commercial Solar",
  farm: "Solar Farm",
  battery: "Home Battery",
  solarBattery: "Solar + Battery Extension",
};

export type PipelineCardMetric = {
  key: string;
  label: string;
  value: string;
  hint: string;
};

export type PipelineCardModel = {
  type: PipelineProjectType;
  typeLabel: string;
  customerName: string;
  location: string;
  overdue: boolean;
  overdueLabel: string | null;
  dueText: string | null;
  nextTitle: string | null;
  systemKw: number | null;
  batteryKwh: number | null;
  valueLabel: string;
  ratingLabel: string;
  ratingHint: string;
  droneCleaning: boolean;
  metrics: PipelineCardMetric[];
  /** Suburb, state and postcode read from the lead's address; null when the address doesn't hold them. */
  suburb: string | null;
  state: string | null;
  postcode: string | null;
  /** 0–7 position of the lead's sales stage, its label, and the card colour for that stage. */
  stageIndex: number;
  stageLabel: string;
  accent: string;
  /** Pill shown on the card: late (overdue or no next action), soon, or on track. */
  status: { tone: "late" | "soon" | "ok"; label: string };
};

/**
 * Card colour by sales stage, cool to warm to done (design 21 Dec 2026,
 * claude/pipeline-cards-design.md). The stage name and progress dots always
 * show as well, so colour is never the only cue.
 */
export const STAGE_ACCENT: Record<LeadStage, string> = {
  NEW_LEAD: "#94A3B8",
  APPOINTMENT: "#60A5FA",
  SITE_ASSESSMENT: "#22D3EE",
  DESIGNING: "#A78BFA",
  PROPOSAL_SENT: "#FFD23F",
  DEPOSIT_PAID: "#F5A524",
  INSTALLING: "#FF8A4C",
  PAYMENT_COMPLETED: "#4ADE80",
};

export function stageCard(stage: LeadStage): { stageIndex: number; stageLabel: string; accent: string } {
  const i = LEAD_STAGES.indexOf(stage);
  return {
    stageIndex: i < 0 ? 0 : i,
    stageLabel: LEAD_STAGE_LABEL[stage] ?? LEAD_STAGE_LABEL.NEW_LEAD,
    accent: STAGE_ACCENT[stage] ?? STAGE_ACCENT.NEW_LEAD,
  };
}

const STATES = "NSW|VIC|QLD|SA|WA|TAS|ACT|NT";
const LOCALITY = new RegExp(`^(.*?)[\\s,]*\\b(${STATES})\\b[\\s,]*(\\d{4})?$`, "i");

/**
 * Suburb, state and postcode from an Australian address such as
 * "25 Gilbert Street, Colyton NSW 2760, Australia". Parts the address
 * doesn't hold come back null; nothing is guessed.
 */
export function addressParts(address: string | null | undefined): {
  suburb: string | null;
  state: string | null;
  postcode: string | null;
} {
  const none = { suburb: null, state: null, postcode: null };
  if (!address) return none;
  const parts = address
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p && !/^australia$/i.test(p));
  for (let i = parts.length - 1; i >= 0; i--) {
    let part = parts[i]!;
    let postcode: string | null = null;
    // A postcode on its own after the state ("Colyton NSW, 2760").
    if (/^\d{4}$/.test(part) && i > 0) {
      postcode = part;
      part = parts[--i]!;
    }
    const m = LOCALITY.exec(part);
    if (!m) continue;
    let suburb = m[1]?.trim() || null;
    // "Colyton, NSW 2760": the suburb is the part before.
    if (!suburb && i > 0) suburb = parts[i - 1]!;
    // A street left in the same part ("12 Main St Colyton NSW") can't be split safely, so keep the whole.
    return {
      suburb: suburb || null,
      state: m[2]!.toUpperCase(),
      postcode: m[3] ?? postcode,
    };
  }
  // No state written: "27 Bowman Avenue Castle Hill 2154". The suburb is the words
  // after the street type and before the postcode; the state comes from the postcode.
  const flat = parts.join(" ").replace(/\s+/g, " ").trim();
  const pc = /^(.*?)\s+(\d{4})$/.exec(flat);
  if (pc) {
    const before = pc[1]!.split(" ");
    let start = -1;
    before.forEach((w, i) => {
      if (STREET_TYPES.has(w.toLowerCase().replace(/[.,]/g, ""))) start = i;
    });
    const words = start >= 0 ? before.slice(start + 1) : parts.length > 1 ? parts[parts.length - 1]!.replace(/\s*\d{4}$/, "").split(" ") : [];
    const suburb = words.join(" ").trim();
    if (suburb) return { suburb, state: stateFromPostcode(pc[2]!), postcode: pc[2]! };
  }
  return none;
}

const STREET_TYPES = new Set([
  "street", "st", "road", "rd", "avenue", "ave", "av", "drive", "dr", "place", "pl", "court", "ct", "crescent", "cres",
  "close", "cl", "lane", "ln", "way", "parade", "pde", "highway", "hwy", "boulevard", "blvd", "circuit", "cct", "terrace",
  "tce", "grove", "gr", "square", "sq", "esplanade", "esp", "parkway", "pkwy", "rise", "row", "walk", "loop", "track",
]);

/** Australia Post postcode ranges → state (null when outside them). */
export function stateFromPostcode(pc: string): string | null {
  const n = Number(pc);
  if (!Number.isInteger(n)) return null;
  if ((n >= 200 && n <= 299) || (n >= 2600 && n <= 2618) || (n >= 2900 && n <= 2920)) return "ACT";
  if ((n >= 1000 && n <= 2599) || (n >= 2619 && n <= 2899) || (n >= 2921 && n <= 2999)) return "NSW";
  if ((n >= 3000 && n <= 3999) || (n >= 8000 && n <= 8999)) return "VIC";
  if ((n >= 4000 && n <= 4999) || (n >= 9000 && n <= 9999)) return "QLD";
  if (n >= 5000 && n <= 5999) return "SA";
  if (n >= 6000 && n <= 6999) return "WA";
  if (n >= 7000 && n <= 7999) return "TAS";
  if (n >= 800 && n <= 999) return "NT";
  return null;
}

/** "Colyton NSW 2760"; null when the address has no suburb. */
export function suburbLine(parts: { suburb: string | null; state: string | null; postcode: string | null }): string | null {
  if (!parts.suburb) return null;
  return [parts.suburb, parts.state, parts.postcode].filter(Boolean).join(" ");
}

const TYPE_ALIASES: Record<string, PipelineProjectType> = {
  residential: "residential",
  "residential solar": "residential",
  home: "residential",
  house: "residential",
  apartments: "apartments",
  apartment: "apartments",
  "apartment complex": "apartments",
  "apartment complex solar": "apartments",
  strata: "apartments",
  commercial: "commercial",
  "commercial solar": "commercial",
  farm: "farm",
  "solar farm": "farm",
  "solar farms": "farm",
  battery: "battery",
  "home battery": "battery",
  "battery only": "battery",
  solarbattery: "solarBattery",
  "solar battery": "solarBattery",
  "solar + battery": "solarBattery",
  "solar+battery": "solarBattery",
  "solar + battery extension": "solarBattery",
  "solar and battery": "solarBattery",
};

function haystack(lead: PipelineLead): string {
  return [lead.projectType, lead.propertyType, lead.property, lead.source, lead.customerName, lead.address]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function explicitType(lead: PipelineLead): PipelineProjectType | null {
  for (const raw of [lead.projectType, lead.propertyType, lead.property]) {
    if (!raw) continue;
    const key = raw.trim().toLowerCase();
    if (TYPE_ALIASES[key]) return TYPE_ALIASES[key]!;
    if (key.includes("apartment") || key.includes("strata")) return "apartments";
    if (key.includes("farm")) return "farm";
    if (key.includes("commercial")) return "commercial";
    if (key.includes("battery") && key.includes("solar")) return "solarBattery";
    if (key.includes("battery")) return "battery";
    if (key.includes("residential") || key.includes("home")) return "residential";
  }
  return null;
}

function keywordType(text: string): PipelineProjectType | null {
  if (/solar\s*(\+|and)\s*battery|battery extension/.test(text)) return "solarBattery";
  if (/\bhome battery\b|\bbattery only\b/.test(text)) return "battery";
  if (/\bapartment|\bstrata\b|\bunit complex\b/.test(text)) return "apartments";
  if (/\bsolar farms?\b|\butility[-\s]?scale\b/.test(text)) return "farm";
  if (/\bcommercial\b|\bwarehouse\b|\bindustrial\b|\boffice\b/.test(text)) return "commercial";
  if (/\bbattery\b/.test(text) && !/\bsolar\b/.test(text)) return "battery";
  return null;
}

const positive = (n: unknown): number | null => (typeof n === "number" && Number.isFinite(n) && n > 0 ? n : null);

/** System size: the selected quote's, else the roof design's (as on the customer record). */
export function systemKwOf(lead: PipelineLead): number | null {
  return positive(lead.selectedQuote?.systemKw) ?? positive(lead.roofDesign?.systemKw);
}

/** Battery size: the selected quote's, else one recorded on the lead. */
export function batteryKwhOf(lead: PipelineLead): number | null {
  return positive(lead.selectedQuote?.batteryKwh) ?? positive(lead.batteryKwh);
}

/**
 * The money figure on a card, matching the customer record's quote chip:
 * the selected quote (accepted, or the only open one), "from" the lowest of
 * several open options, else the lead's estimate.
 */
export function cardValue(lead: PipelineLead): { label: string; value: string; marker: "selected" | "from" | "estimate" | null } {
  const sq = lead.selectedQuote;
  if (sq && sq.totalCents > 0) {
    const value = moneyLabel(sq.totalCents / 100);
    if (!sq.accepted && sq.options > 1) return { label: `From · ${sq.options} options`, value, marker: "from" };
    return { label: sq.accepted ? "Selected quote · accepted" : "Selected quote", value, marker: "selected" };
  }
  const est = moneyLabel(lead.estimatedValue);
  return est ? { label: "Estimate", value: est, marker: "estimate" } : { label: "Value", value: "—", marker: null };
}

/** Every quote on the lead (open, accepted and past), as the record counts them. */
export function quoteCount(lead: PipelineLead): number | null {
  return lead.quotes?.total ?? lead.openQuotes?.count ?? null;
}

/** Choose the card variant from live lead fields, then size, then keywords. */
export function pipelineProjectType(lead: PipelineLead): PipelineProjectType {
  const named = explicitType(lead);
  if (named) return named;

  const text = haystack(lead);
  const keyed = keywordType(text);
  if (keyed) return keyed;

  const kw = systemKwOf(lead);
  const kwh = batteryKwhOf(lead);
  if (kwh && !kw) return "battery";
  if (kwh && kw) return "solarBattery";
  if (kw != null && kw >= 100) return "farm";
  if (kw != null && kw >= 30) return "commercial";
  if (kw != null && kw >= 20) return "apartments";
  return "residential";
}

function formatKw(n: number): string {
  return `${+n.toFixed(n >= 100 ? 0 : 1)} kW`;
}

function formatKwh(n: number): string {
  return `${+n.toFixed(1)} kWh`;
}

function ratingOf(lead: PipelineLead): { label: string; hint: string } {
  if (typeof lead.rating === "number" && Number.isFinite(lead.rating)) {
    const reviews =
      typeof lead.reviewCount === "number" && lead.reviewCount > 0
        ? `${lead.reviewCount} review${lead.reviewCount === 1 ? "" : "s"}`
        : "Rating";
    return { label: lead.rating.toFixed(1), hint: reviews };
  }
  if (lead.signals && typeof lead.signals.intent === "number") {
    return { label: String(lead.signals.intent), hint: "Intent" };
  }
  const value = moneyLabel(lead.estimatedValue);
  if (value) return { label: value, hint: "Est. value" };
  return { label: "—", hint: "Rating" };
}

function moneyLabel(n: number | null): string {
  if (!n) return "";
  return n >= 50_000 ? compactAud(n) : aud(n);
}

function capacityMetric(type: PipelineProjectType, kw: number | null, kwh: number | null): PipelineCardMetric {
  if (type === "battery") {
    return {
      key: "capacity",
      label: "Capacity",
      value: kwh ? formatKwh(kwh) : "—",
      hint: "Storage",
    };
  }
  if (type === "solarBattery") {
    return {
      key: "capacity",
      label: "Storage",
      value: kwh ? formatKwh(kwh) : kw ? formatKw(kw) : "—",
      hint: kwh ? "Battery" : "System size",
    };
  }
  if (type === "farm") {
    return {
      key: "capacity",
      label: "Capacity",
      value: kw ? (kw >= 1000 ? `${+(kw / 1000).toFixed(2)} MW` : formatKw(kw)) : "—",
      hint: "System size",
    };
  }
  return {
    key: "capacity",
    label: "Capacity",
    value: kw ? formatKw(kw) : "—",
    hint: "System size",
  };
}

export function pipelineCardModel(lead: PipelineLead, now = new Date()): PipelineCardModel {
  const type = pipelineProjectType(lead);
  const kw = systemKwOf(lead);
  const kwh = batteryKwhOf(lead);
  const rating = ratingOf(lead);
  const tone = leadUrgency(lead, now);
  const overdue = tone === "late";
  const due = lead.nextAction ? describeDue(lead.nextAction.dueAt, now) : null;
  const overdueLabel = overdue
    ? lead.nextAction?.overdue
      ? "OVERDUE"
      : lead.responseOverdue
        ? "OVERDUE"
        : "NO ACTION"
    : null;
  const valueLabel = moneyLabel(lead.estimatedValue) || "—";
  const quotes = lead.openQuotes?.count ?? lead.quotes?.total ?? 0;

  const metrics: PipelineCardMetric[] = [
    {
      key: "rating",
      label: rating.hint === "Est. value" ? "Value" : rating.hint === "Intent" ? "Intent" : "Rating",
      value: rating.label,
      hint: rating.hint,
    },
    capacityMetric(type, kw, kwh),
    {
      key: "third",
      label: type === "solarBattery" ? "System" : "Value",
      value: type === "solarBattery" ? (kw ? formatKw(kw) : valueLabel) : valueLabel,
      hint: type === "solarBattery" ? "Solar size" : quotes ? `${quotes} quote${quotes === 1 ? "" : "s"}` : "Estimate",
    },
  ];

  return {
    type,
    typeLabel: PIPELINE_PROJECT_LABEL[type],
    customerName: lead.customerName,
    location: suburbOf(lead.address),
    overdue,
    overdueLabel,
    dueText: due?.text ?? (lead.nextAction ? null : "No next action"),
    nextTitle: lead.nextAction?.title ?? null,
    systemKw: kw,
    batteryKwh: kwh,
    valueLabel,
    ratingLabel: rating.label,
    ratingHint: rating.hint,
    droneCleaning: lead.droneCleaning === true,
    metrics,
    ...addressParts(lead.address),
    ...stageCard(lead.stage),
    status:
      tone === "late"
        ? { tone: "late", label: overdueLabel === "NO ACTION" ? "No next action" : "Overdue" }
        : tone === "soon"
          ? { tone: "soon", label: "Due soon" }
          : { tone: "ok", label: lead.status === "LOST" ? "Lost" : "On track" },
  };
}
