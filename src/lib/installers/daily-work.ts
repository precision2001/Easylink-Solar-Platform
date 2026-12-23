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
const touched = (l: L) => Date.parse(l.updatedAt ?? l.createdAt ?? "") || 0;

/** Leads in each work list, the ones left longest first. Lost leads are left out. */
export function groupWork<T extends L>(leads: T[]): Record<string, T[]> {
  const out: Record<string, T[]> = Object.fromEntries(WORK_LISTS.map((w) => [w.stage, [] as T[]]));
  for (const l of leads) if (l.status !== "LOST") out[l.stage ?? "NEW_LEAD"]?.push(l);
  for (const k of Object.keys(out)) out[k]!.sort((a, b) => touched(a) - touched(b));
  return out;
}

/** Whole days since anything changed on the lead. */
export const daysQuiet = (l: L, now: number = Date.now()) => (touched(l) ? Math.max(0, Math.floor((now - touched(l)) / 86_400_000)) : 0);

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
