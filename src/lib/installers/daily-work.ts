import type { InstallerLeadSummary } from "@/lib/installers/leads";

/** Tabs on the customer record. */
export const RECORD_TABS = ["activity", "details", "documents", "quote", "install"] as const;
export type RecordTab = (typeof RECORD_TABS)[number];
export const asRecordTab = (v: string | null | undefined): RecordTab => (RECORD_TABS.includes(v as RecordTab) ? (v as RecordTab) : "activity");

export const recordHref = (leadId: string, tab?: RecordTab) =>
  `/installers/dashboard/customers/record/${encodeURIComponent(leadId)}${tab && tab !== "activity" ? `?tab=${tab}` : ""}`;

export type WorkList = { stage: string; label: string; next: string; tab: RecordTab };

/** An installer's work, one list for each stage where they have something to do. */
export const WORK_LISTS: WorkList[] = [
  { stage: "NEW_LEAD", label: "Call new leads", next: "Call them and book a site visit", tab: "activity" },
  { stage: "APPOINTMENT", label: "Site visits", next: "Do the site visit and add the photos", tab: "documents" },
  { stage: "SITE_ASSESSMENT", label: "Finish site checks", next: "Upload what is missing from the visit", tab: "documents" },
  { stage: "DESIGNING", label: "Design and quote", next: "Finish the design and send the quote", tab: "quote" },
  { stage: "PROPOSAL_SENT", label: "Follow up quotes", next: "Ring them about the quote", tab: "quote" },
  { stage: "DEPOSIT_PAID", label: "Get ready to install", next: "Get the approval in and order the kit", tab: "install" },
  { stage: "INSTALLING", label: "Finish installs", next: "Finish the site paperwork and documents", tab: "install" },
];

export const workListFor = (stage: string | null | undefined) => WORK_LISTS.find((w) => w.stage === (stage ?? "NEW_LEAD")) ?? null;

type L = Pick<InstallerLeadSummary, "id" | "stage" | "status" | "updatedAt" | "createdAt">;
const arrived = (l: L) => Date.parse(l.createdAt ?? l.updatedAt ?? "") || 0;
const touched = (l: L) => Date.parse(l.updatedAt ?? l.createdAt ?? "") || 0;

/**
 * Leads in each work list. New leads come newest first, because a fresh enquiry
 * goes cold quickest; every other list puts the ones left longest first. Lost
 * leads are left out.
 */
export function groupWork<T extends L>(leads: T[]): Record<string, T[]> {
  const out: Record<string, T[]> = Object.fromEntries(WORK_LISTS.map((w) => [w.stage, [] as T[]]));
  for (const l of leads) if (l.status !== "LOST") out[l.stage ?? "NEW_LEAD"]?.push(l);
  for (const k of Object.keys(out)) out[k]!.sort((a, b) => touched(a) - touched(b));
  out.NEW_LEAD!.sort((a, b) => arrived(b) - arrived(a));
  return out;
}

/** Whole days since anything changed on the lead. */
export const daysQuiet = (l: L, now: number = Date.now()) => (touched(l) ? Math.max(0, Math.floor((now - touched(l)) / 86_400_000)) : 0);

/** Whole days a follow-up is past due; 0 when it is due today or later. */
export const daysLate = (dueAt: string, now: number = Date.now()) => Math.max(0, Math.floor((now - (Date.parse(dueAt) || now)) / 86_400_000));

/** The last nine digits, so 0411 191 465 and +61 411 191 465 count as one number. */
const phoneKey = (phone: string | null | undefined) => {
  const d = (phone ?? "").replace(/\D/g, "");
  return d.length >= 9 ? d.slice(-9) : null;
};

/**
 * Leads that share a phone number or email with another open lead, each with the
 * id of the other one: usually one customer entered twice.
 */
export function doubledUp(leads: Pick<InstallerLeadSummary, "id" | "status" | "customerPhone" | "customerEmail">[]): Map<string, string> {
  const seen = new Map<string, string[]>();
  for (const l of leads) {
    if (l.status === "LOST") continue;
    for (const k of [phoneKey(l.customerPhone), l.customerEmail?.trim().toLowerCase() || null]) if (k) seen.set(k, [...(seen.get(k) ?? []), l.id]);
  }
  const out = new Map<string, string>();
  for (const ids of seen.values()) for (const id of ids) {
    const other = ids.find((x) => x !== id);
    if (other && !out.has(id)) out.set(id, other);
  }
  return out;
}

/** A number the phone can dial, or null when there isn't a usable one. */
export function dialable(phone: string | null | undefined): string | null {
  const d = (phone ?? "").replace(/[^\d+]/g, "");
  return d.replace(/\D/g, "").length >= 8 ? d : null;
}

/** "Mary Anne Smith" -> first name "Mary Anne", last name "Smith". */
export function splitName(full: string): { firstName: string; lastName: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return { firstName: parts[0] ?? "", lastName: "" };
  return { firstName: parts.slice(0, -1).join(" "), lastName: parts[parts.length - 1]! };
}
