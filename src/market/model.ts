/**
 * EasyLink Marketplace: Ready Sites and Ready Deals.
 *
 * Ready Site: a customer who is ready for installation (payment and/or
 * installation confirmed), offered to installers for a fixed amount. EasyLink
 * creates them from customers with no installer (direct, or from lead lists),
 * and installers with more leads than they can install pass theirs on. Whoever
 * buys first gets the customer, as a job on the normal journey.
 *
 * Ready Deal: an installer's promotion (one item, a bundle, solar, battery or
 * both) that customers buy on the website. EasyLink approves every deal before
 * it goes live. The customer pays 50% when they accept the deal and 50% before
 * installation starts; refunds follow EasyLink's standard policy.
 */
import { batteryStcs, solarStcs } from "../jobs/stc.js";
import { STC_PRICE } from "../jobs/docs.js";

/** "consent": waiting for the customer to approve being passed to another installer. */
export type SiteStatus = "draft" | "consent" | "review" | "live" | "sold" | "withdrawn";

/**
 * The customer's say on being passed to a partner installer. Nothing about the
 * customer is offered to installers until this is "approved" (the customer
 * tapped Approve on the link) or "recorded" (EasyLink recorded consent given
 * another way, e.g. a signed quote with the partner-installer clause, with a note).
 */
export type SiteConsent = {
  status: "requested" | "approved" | "declined" | "expired" | "recorded";
  requestedAt?: string;
  expiresAt?: string;
  /** SHA-256 of the one-time link token; the token itself is only in the SMS and email. */
  tokenHash?: string;
  /** Kept after the customer answers so the same link still shows what they chose. */
  decidedTokenHash?: string;
  /** How many times the customer has been asked (at most 2 without talking to them). */
  attempts?: number;
  sentTo?: ("sms" | "email")[];
  decidedAt?: string;
  /** Who recorded it (staff) and how, when not by the customer's own tap. */
  recordedBy?: string;
  note?: string;
  /** What the customer approved: changing these after approval needs a new approval. */
  approvedTerms?: { contractValue: number; kw: number; batteryKwh: number };
};

/**
 * What EasyLink checked before an installer can sell Ready Deals or buy and
 * pass on Ready Sites. Installers submit it; EasyLink staff check and approve.
 */
export type InstallerVetting = {
  id: string; // = installerId
  rev: number;
  installerId: string;
  businessName: string;
  abn: string;
  licence: { number: string; state: string; expiry: string };
  accreditation: { number: string; expiry: string; battery: boolean };
  insurance: { insurer: string; expiry: string; coverMillions: number };
  status: "submitted" | "approved" | "changes_needed" | "suspended";
  review?: { by: string; at: string; note?: string };
  submittedAt: string;
  updatedAt: string;
};

/** ABN check digits (ATO algorithm): 11 digits, weighted sum mod 89 = 0 after subtracting 1 from the first digit. */
export function validAbn(abn: string): boolean {
  const d = abn.replace(/\s/g, "");
  if (!/^\d{11}$/.test(d)) return false;
  const w = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];
  const sum = d.split("").reduce((t, c, i) => t + (Number(c) - (i === 0 ? 1 : 0)) * w[i]!, 0);
  return sum % 89 === 0;
}

export const formatAbn = (abn: string) => abn.replace(/\D/g, "").replace(/^(\d{2})(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3 $4");

/** Why an installer can't trade on the marketplace today (empty = they can). */
export function vettingProblems(v: InstallerVetting | undefined | null, opts: { battery?: boolean; today?: string } = {}): string[] {
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  if (!v) return ["EasyLink hasn't checked your business details yet. Send them from Marketplace → Get approved."];
  if (v.status === "suspended") return ["Your marketplace access is suspended. Contact EasyLink."];
  if (v.status !== "approved") return ["EasyLink is still checking your business details."];
  const out: string[] = [];
  if (!v.licence.expiry || v.licence.expiry < today) out.push("Your electrical contractor licence has expired.");
  if (!v.accreditation.expiry || v.accreditation.expiry < today) out.push("Your SAA accreditation has expired.");
  if (!v.insurance.expiry || v.insurance.expiry < today) out.push("Your public liability insurance has expired.");
  if (opts.battery && !v.accreditation.battery) out.push("Battery work needs a battery endorsement on your accreditation.");
  return out;
}

/** Business days after a date (weekends skipped; public holidays not counted). */
export function addBusinessDays(fromIso: string, days: number): string {
  const d = new Date(fromIso);
  let left = days;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) left--;
  }
  return d.toISOString();
}
export type DealStatus = "draft" | "review" | "live" | "paused" | "ended" | "rejected";

export type MarketSystem = {
  panels?: { model: string; watts: number; count: number };
  inverter?: { model: string; kw: number; hybrid?: boolean };
  battery?: { model: string; usableKwh: number };
  extras: { name: string; qty: number }[];
};

export type ReadySite = {
  id: string;
  ref: string;
  rev: number;
  status: SiteStatus;
  /** EasyLink (staff) or an installer passing on a lead they can't install. */
  createdBy: { kind: "easylink" | "installer"; id: string; name: string };
  /** Private until sold: only EasyLink, the seller and the buyer see these. */
  customer: { name: string; phone?: string; email?: string; street?: string; customerId?: string; leadId?: string };
  suburb: string;
  state: string;
  postcode: string;
  lat?: number;
  lng?: number;
  roof?: string;
  storeys?: string;
  phases?: 1 | 3;
  system: MarketSystem;
  /** What's already confirmed. A site can't go live without at least one. */
  confirmed: { payment: boolean; depositPaid: number; installation: boolean; windowFrom?: string; windowTo?: string };
  /** What the customer has agreed to pay the installer, AUD incl. GST, before STCs. */
  contractValue: number;
  /** What the buying installer pays for the site, AUD incl. GST. */
  siteFee: number;
  documents: { name: string; fileId?: string }[];
  notes?: string;
  visibility: { area: "service_area" | "everyone"; eliteHeadStartHours: number; endsAt?: string };
  review?: { by: string; at: string; note?: string };
  consent?: SiteConsent;
  publishedAt?: string;
  buyer?: { id: string; name: string; at: string; jobId: string };
  views: number;
  createdAt: string;
  updatedAt: string;
};

export type DealItem = { category: "panel" | "inverter" | "battery" | "ev_charger" | "heat_pump" | "portable" | "other"; model: string; qty: number; watts?: number; kw?: number; hybrid?: boolean; usableKwh?: number };

export type ReadyDeal = {
  id: string;
  ref: string;
  rev: number;
  status: DealStatus;
  installerId: string;
  installerName: string;
  type: "single" | "bundle" | "solar" | "battery" | "solar_battery" | "everything";
  title: string;
  description?: string;
  items: DealItem[];
  buildingTypes: ("house" | "townhouse" | "unit" | "business")[];
  /** What the customer pays, AUD incl. GST, after the STC discount. */
  price: number;
  wasPrice?: number;
  badge?: string;
  /** Where the equipment comes from: EasyLink stock, or the installer's own supplier. */
  stockSource: "easylink" | "own";
  /** Postcodes the installer will install in, e.g. "2145-2155, 2112". */
  serviceAreas: string;
  quantity: number;
  sold: number;
  endsAt?: string;
  review?: { by: string; at: string; note?: string };
  publishedAt?: string;
  views: number;
  createdAt: string;
  updatedAt: string;
};

export type DealOrder = {
  id: string;
  ref: string;
  dealId: string;
  dealRef: string;
  installerId: string;
  jobId: string;
  customer: { name: string; phone: string; email: string; street: string; suburb: string; state: string; postcode: string; customerId: string };
  building: string;
  owner: true;
  /** Contact about this order (service), from this installer and EasyLink only. */
  consentAt: string;
  termsAt: string;
  /** Optional marketing, asked separately for each business; both off unless ticked. */
  marketing?: { installer: boolean; easylink: boolean; at: string };
  price: number;
  depositInvoiceId: string;
  /** Lets the website pay the deposit for a buyer who has no portal login yet. */
  payToken: string;
  status: "deposit_due" | "active" | "cancelled" | "refunded";
  cancel?: { at: string; by: string; reason: string; refund: number };
  createdAt: string;
};

/** EasyLink's standard refund policy for Ready Deals (shown at checkout, in emails and on orders). Confirm the wording with your lawyer. */
export const REFUND_POLICY = [
  "Change your mind within 10 business days of buying: full refund of anything paid.",
  "If the installer's site check finds the system can't be installed as described: full refund.",
  "After that, before installation starts: refund of what you've paid, less costs already incurred for your job (such as equipment ordered for you), itemised by EasyLink.",
  "Refunds go back to the original payment method within 10 business days.",
];

export const MEMBERSHIP_LIVE_DEALS: Record<string, number> = { starter: 2, professional: 6, elite: 20 };

/** "2145-2155, 2112" → test for a postcode. */
export function inAreas(areas: string, postcode: string): boolean {
  const pc = Number(postcode);
  if (!/^\d{4}$/.test(postcode)) return false;
  return areas
    .split(/[,\s]+/)
    .filter(Boolean)
    .some((part) => {
      const [a, b] = part.split("-").map((x) => Number(x.trim()));
      if (!Number.isFinite(a)) return false;
      return b !== undefined && Number.isFinite(b) ? pc >= Math.min(a!, b) && pc <= Math.max(a!, b) : pc === a;
    });
}

export function validAreas(areas: string): boolean {
  const parts = areas.split(/[,\s]+/).filter(Boolean);
  return parts.length > 0 && parts.every((p) => /^\d{4}(-\d{4})?$/.test(p));
}

/** STC zone rating by state until the installer confirms the postcode zone (zones 3 and 4 cover most homes). */
export function zoneFor(state: string): number {
  return { VIC: 1.185, TAS: 1.185, NT: 1.622 }[state.toUpperCase()] ?? 1.382;
}

export function systemOf(items: DealItem[]): MarketSystem {
  const panel = items.find((i) => i.category === "panel");
  const invs = items.filter((i) => i.category === "inverter");
  const bats = items.filter((i) => i.category === "battery");
  const usable = bats.reduce((t, b) => t + (b.usableKwh ?? 0) * b.qty, 0);
  return {
    panels: panel ? { model: panel.model, watts: panel.watts ?? 0, count: panel.qty } : undefined,
    inverter: invs.length ? { model: invs.map((i) => i.model).join(" + "), kw: invs.reduce((t, i) => t + (i.kw ?? 0) * i.qty, 0), hybrid: invs.some((i) => i.hybrid) } : undefined,
    battery: bats.length ? { model: bats.map((b) => (b.qty > 1 ? `${b.model} × ${b.qty}` : b.model)).join(" + "), usableKwh: Math.round(usable * 100) / 100 } : undefined,
    extras: items.filter((i) => !["panel", "inverter", "battery"].includes(i.category)).map((i) => ({ name: i.model, qty: i.qty })),
  };
}

export const kwOf = (s: MarketSystem) => (s.panels ? Math.round((s.panels.watts * s.panels.count) / 10) / 100 : 0);

/** The rules a system must meet, and the STC estimate. Errors block publishing; warnings are shown. */
export function checkSystem(s: MarketSystem, state = "NSW", at = new Date().toISOString()) {
  const errors: string[] = [];
  const warnings: string[] = [];
  const kw = kwOf(s);
  const inv = s.inverter?.kw ?? 0;
  if (kw > 0 && !inv) errors.push("Solar panels need an inverter.");
  // CER: panel capacity can be up to 133% of the inverter's for STCs.
  const oversized = kw > 0 && inv > 0 && kw / inv > 1.33 + 1e-9;
  if (oversized) errors.push(`${kw} kW of panels is more than 133% of the ${inv} kW inverter, so it wouldn't qualify for STCs.`);
  if (s.battery && s.battery.usableKwh > 0 && s.inverter && !s.inverter.hybrid) warnings.push("The battery needs a hybrid inverter or its own battery inverter.");
  if (inv > 10) warnings.push("Inverters over 10 kVA usually need three-phase power and network approval.");
  if (s.battery && s.battery.usableKwh > 50) warnings.push("Only the first 50 kWh of battery attracts STCs.");
  const solar = kw > 0 && inv > 0 && !oversized ? solarStcs(kw, zoneFor(state), at) : 0;
  const battery = s.battery?.usableKwh ? batteryStcs(Math.min(s.battery.usableKwh, 50), at) : 0;
  return { kw, errors, warnings, stcs: { solar, battery, total: solar + battery, value: (solar + battery) * STC_PRICE, price: STC_PRICE } };
}

/** An installer's rough numbers on a Ready Site before buying (they can adjust kit and labour in the portal). */
export function siteEstimate(site: ReadySite, kitPerKw = 650, kitPerKwh = 600, labourPerKw = 350) {
  const c = checkSystem(site.system, site.state);
  const contractExGst = site.contractValue / 1.1;
  const kit = c.kw * kitPerKw + (site.system.battery?.usableKwh ?? 0) * kitPerKwh;
  const labour = Math.max(1200, c.kw * labourPerKw);
  const feeExGst = site.siteFee / 1.1;
  const r = (n: number) => Math.round(n);
  // The installer keeps the STC value as the registered agent's payment, on top of what the customer pays after STCs.
  return { contractExGst: r(contractExGst), stcValue: r(c.stcs.value), kit: r(kit), labour: r(labour), siteFeeExGst: r(feeExGst), margin: r(contractExGst - kit - labour - feeExGst), note: "Contract value is before the STC discount; the STC value offsets it. Kit and labour are typical figures; change them to yours." };
}
