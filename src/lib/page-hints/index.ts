/**
 * Tooltip text for page titles and section headings in the three portals (see claude/tooltip-guide.md).
 * HintLayer reads these: the page title by the page's address, other headings by their words.
 * Heading keys are the heading's words in lower case, with counts and numbers taken out (see `norm`).
 */
import { CUSTOMER_MENU_HINTS } from "@/lib/menu-hints/customer";
import { INSTALLER_MENU_HINTS } from "@/lib/menu-hints/installer";
import { OPERATIONS_MENU_HINTS } from "@/lib/menu-hints/operations";
import { CUSTOMER_HEADINGS, INSTALLER_HEADINGS, OPS_HEADINGS } from "./headings";

export type Portal = "ops" | "installer" | "customer";

/** Public pages that sit under a portal's address but aren't part of the portal. */
const NOT_PORTAL = [/^\/customers\/?$/, /^\/customers\/auth/, /^\/installers\/?$/, /^\/installers\/auth/, /^\/installers\/landing/, /^\/installers\/membership/];

export function portalOf(path: string): Portal | null {
  if (NOT_PORTAL.some((r) => r.test(path))) return null;
  if (path.startsWith("/master")) return "ops";
  if (path.startsWith("/installers")) return "installer";
  if (path.startsWith("/customers")) return "customer";
  return null;
}

export const norm = (s: string) =>
  s.toLowerCase().replace(/[‘’]/g, "'").replace(/\(\d+\)|\b\d+\b/g, "").replace(/\s+/g, " ").trim().replace(/^[\s:·-]+|[\s:·-]+$/g, "");

const O = OPERATIONS_MENU_HINTS, I = INSTALLER_MENU_HINTS, C = CUSTOMER_MENU_HINTS;

/** Page title text by address. `[id]` matches one part of the address. */
const PAGES: Record<Portal, Record<string, string | undefined>> = {
  ops: {
    "/master": O.overview, "/master/dashboard": O.overview, "/master/sales": O.sales, "/master/quotes-leads": O.quotes,
    "/master/pipeline": O.pipeline, "/master/signals": O.signals, "/master/dispatch": O.dispatch,
    "/master/easylink-container": O.easylinkContainer, "/master/ai-bookings": O.easylinkContainer, "/master/booking-link": O.bookingLink,
    "/master/jobs": O.jobs, "/master/job-journeys": O.journeys, "/master/installers": O.installers, "/master/ready-sites": O.ready,
    "/master/ready-deals": O.readyDeals, "/master/control-panels": O.controlPanels, "/master/insights": O.insights, "/master/ai-control": O.aiControl,
    "/master/ai-spend": O.aiSpend, "/master/live-journeys": O.aiJourneys, "/master/ai-approvals": O.aiApprovals,
    "/master/ai-decisions": O.aiDecisions, "/master/ai-screens": O.aiScreens, "/master/policies": O.aiPolicies,
    "/master/testing-autonomy": O.aiQuality, "/master/fleet-live": O.fleet, "/master/drone-flights": O.drone, "/master/vpp-trading": O.vpp,
    "/master/quote-tester": O.pengine, "/master/price-book": O.pbook, "/master/place-order": O.order, "/master/orders": O.dOrders,
    "/master/payments": O.payments, "/master/pricing-stock": O.dPricing, "/master/solar-designer": O.designs,
    "/master/equipment-validity": O.validity, "/master/compatibility": O.compatibility, "/master/contact-centre": O.cc,
    "/master/dialer": O.dialer, "/master/calls": O.calls, "/master/call-review": O.review, "/master/campaigns": O.campaigns,
    "/master/contact-lists": O.lists, "/master/do-not-call": O.doNotCall, "/master/inbox": O.inbox, "/master/email": O.email,
    "/master/admin": O.admin, "/master/installer-accounts": O.aInstallers, "/master/admin/installers": O.aInstallers,
    "/master/projects": O.aCustomers, "/master/admin/customers": O.aCustomers, "/master/admin/partners": O.aPartners,
    "/master/admin/approvals": O.aApprovals, "/master/admin/plans": O.aPlans, "/master/admin/promotions": O.aPromos,
    "/master/admin/staff": O.aStaff, "/master/admin/audit": O.aAudit, "/master/admin/settings": O.aSettings,
    "/master/handover-review": O.handover, "/master/installer-payouts": O.payouts,
    "/master/control-panels/[id]": "One account's control panel: every AI, message, feature, task and limit, what is in force now, and what decided it. Read only for now.",
    "/master/customers/[id]": "One customer's full record: their lead, designs, quotes, job, messages, documents and history in one place.",
    "/master/job-journeys/[id]": "One job from start to finish: each step, who did it and when, and what is still to do.",
    "/master/decision-records": "Every step the AI took on one customer, in order, with what it saw and why it decided what it did.",
    "/master/email/accounts": "Connect EasyLink mailboxes (Outlook, Gmail or others) so emails file onto the right customer and job.",
    "/master/installer-trade-accounts": "Installer companies that buy from EasyLink at trade prices, and what each trade account can see and do.",
    "/master/invoices": "Invoices EasyLink has issued: who they're to, the amount, and whether they're paid.",
    "/master/products-pricing": "The products EasyLink sells and their prices, as customers and installers see them.",
  },
  installer: {
    "/installers/dashboard": I.today, "/installers/dashboard/today": I.today, "/installers/dashboard/home": I.overview, "/installers/dashboard/schedule": I.schedule,
    "/installers/dashboard/on-site": I.onsite, "/installers/dashboard/booking-link": I.bookinglink, "/installers/dashboard/ai-assistant": I.aiAssist,
    "/installers/dashboard/sales": I.sales, "/installers/dashboard/customers": I.customers, "/installers/dashboard/leads": I.leads,
    "/installers/dashboard/quotes": I.quotes, "/installers/dashboard/messages": I.messages, "/installers/dashboard/pipeline-status": I.pipeline,
    "/installers/dashboard/project-workflow": I.workflow, "/installers/dashboard/equipment": I.equipment,
    "/installers/dashboard/equipment-validity": I.validity, "/installers/dashboard/compatibility": I.compatibility,
    "/installers/dashboard/reports": I.reports, "/installers/dashboard/pipeline": I.analytics, "/installers/dashboard/ready-sites": I.ready,
    "/installers/dashboard/ready-deals": I.deals, "/installers/dashboard/job-offers": I.offers, "/installers/dashboard/jobs": I.jobs,
    "/installers/dashboard/handover-packs": I.handover, "/installers/dashboard/payouts": I.payouts, "/installers/dashboard/transactions": I.transactions,
    "/installers/dashboard/service-areas": I.areas, "/installers/dashboard/crew": I.crew, "/installers/dashboard/activity": I.activity,
    "/installers/dashboard/documents": I.docs, "/installers/dashboard/reviews": I.reviews, "/installers/dashboard/solar-designer": I.projects,
    "/installers/dashboard/pricing-engine": I.pricing, "/installers/dashboard/my-rates": I.rates, "/installers/dashboard/partner-site": I.partnersite,
    "/installers/dashboard/contact-centre": I.cc, "/installers/dashboard/contact-lists": I.lists, "/installers/dashboard/inbox": I.cinbox,
    "/installers/dashboard/email": I.email, "/installers/dashboard/campaigns": I.campaigns, "/installers/dashboard/ai-agents": I.ai,
    "/installers/dashboard/plan": I.plan, "/installers/dashboard/accounts": I.compat,
    "/installers/dashboard/overview": "Your installer account at a glance: job offers, jobs, payouts and anything waiting for you.",
    "/installers/dashboard/projects": "Your customers' files: their designs, documents and job details.",
    "/installers/dashboard/account": "Your business account: company details, team, service areas and documents.",
    "/installers/dashboard/customers/record/[id]": "One customer's record: their details, design, quote, job steps, messages and documents.",
    "/installers/dashboard/jobs/[id]": "One job: its steps, paperwork, crew, documents and what's needed before the next step.",
    "/installers/dashboard/email/accounts": "Connect your business mailbox so customer emails file onto the right job.",
    "/installers/checkout": "Pay for your EasyLink membership. Your plan starts once payment goes through.",
  },
  customer: {
    "/customers/dashboard": C.dashboard, "/customers/overview": C.dashboard, "/customers/design": C.designs, "/customers/see-it": C.ar,
    "/customers/pricing": C.pricing, "/customers/works": C.works, "/customers/products": C.products, "/customers/payments": C.payments,
    "/customers/project": C.project, "/customers/installer": C.installer, "/customers/messages": C.messages, "/customers/voice": C.voice,
    "/customers/energy-coach": C.coach, "/customers/solar-maintenance": C.maintenance, "/customers/privacy": C.privacy,
    "/customers/connect": "Link your inverter and battery so you can watch them here, and hear when the VPP opens.", "/customers/energy": C.energy, "/customers/vpp": C.vpp, "/customers/book": C.book, "/customers/profile": C.profile,
    "/customers/review": "Tell us how your installer did. Your review helps other homeowners and helps us keep standards high.",
    "/customers/solar-maintenance/request": "Ask for a maintenance visit or panel clean. Pick what you need and we'll book a time with you.",
  },
};

const HEADINGS: Record<Portal, Record<string, string>> = { ops: OPS_HEADINGS, installer: INSTALLER_HEADINGS, customer: CUSTOMER_HEADINGS };

/** Headings that say something about the page itself (such as a plan lock), so they keep their own text even as the page title. */
const OWN_TEXT = new Set(["this is part of the elite plan", "this is part of the pro plan", "online booking is closed right now", "no customers yet"]);

const patterns = Object.fromEntries(
  (Object.keys(PAGES) as Portal[]).map((p) => [
    p,
    Object.entries(PAGES[p])
      .filter((e): e is [string, string] => Boolean(e[1]))
      .map(([route, text]) => [new RegExp(`^${route.replace(/\[id\]/g, "[^/]+")}/?$`), text] as const),
  ]),
) as Record<Portal, (readonly [RegExp, string])[]>;

export function pageHint(portal: Portal, path: string, words = ""): string | undefined {
  if (OWN_TEXT.has(norm(words))) return undefined;
  return patterns[portal].find(([r]) => r.test(path))?.[1];
}

export function headingHint(portal: Portal, _path: string, words: string): string | undefined {
  return HEADINGS[portal][norm(words)];
}

import {
  BUTTON_PATTERNS, CUSTOMER_BUTTONS, CUSTOMER_GREYED, INSTALLER_BUTTONS, INSTALLER_GREYED, OPS_BUTTONS, OPS_GREYED,
} from "./buttons";

const BUTTONS: Record<Portal, Record<string, string>> = { ops: OPS_BUTTONS, installer: INSTALLER_BUTTONS, customer: CUSTOMER_BUTTONS };
const GREYED: Record<Portal, Record<string, string>> = { ops: OPS_GREYED, installer: INSTALLER_GREYED, customer: CUSTOMER_GREYED };

/** A button's key: its words, or `[label]` for a button with only an icon. */
export function buttonKey(words: string, label: string): string {
  const w = norm(words);
  return w || (label ? `[${norm(label)}]` : "");
}

/** Tooltip for a button. A greyed-out button says why it can't be pressed yet, where that's known. */
export function buttonHint(portal: Portal, key: string, greyed: boolean): string | undefined {
  if (!key) return undefined;
  if (greyed && GREYED[portal][key]) return `Can't be pressed yet. ${GREYED[portal][key]}`;
  return BUTTONS[portal][key] ?? BUTTON_PATTERNS[portal].find(([r]) => r.test(key))?.[1];
}

/** Added to tooltips inside an area labelled "Sample data": its buttons don't save anything yet. */
export const SAMPLE_BUTTON_NOTE = "Sample data here for now, so this doesn't save anything yet.";
export const SAMPLE_PAGE_NOTE = "This page shows sample data for now.";

import { CUSTOMER_TERMS, INSTALLER_TERMS, JARGON, OPS_TERMS, SHARED_TERMS } from "./terms";

const TERMS: Record<Portal, Record<string, string>> = { ops: OPS_TERMS, installer: INSTALLER_TERMS, customer: CUSTOMER_TERMS };

/** AI level badges such as "Payouts · Shadow". */
const LEVEL = /·\s*(shadow|recommends|decides)$/;

/**
 * Tooltip for a short label: a badge, table heading, number tile, field or switch label. `jargon` lets a label
 * that doesn't match fall back to the meaning of a short form in it (for table headings, field labels and badges).
 */
export function termHint(portal: Portal, words: string, jargon: boolean): string | undefined {
  const key = norm(words);
  if (!key || key.length > 60) return undefined;
  const exact = TERMS[portal][key] ?? SHARED_TERMS[key];
  if (exact) return exact;
  const level = key.match(LEVEL);
  if (level) return SHARED_TERMS[level[1]!];
  if (!jargon || key.length > 40) return undefined;
  return JARGON.find(([r]) => r.test(key))?.[1];
}
