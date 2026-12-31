/** Installer accounts in Operations: types and the plain rules the screen uses. */
export type AccountStatus = "ACTIVE" | "WAITING" | "SUSPENDED" | "CLOSED";
export type DocCheck = { kind: string; label: string; status: "valid" | "expiring" | "expired" | "missing"; dueAt: string | null };
export type InstallerAccount = {
  id: string; name: string; businessName: string | null; worksFor: string | null; email: string; phone: string | null; address: string | null;
  createdAt: string; lastActiveAt: string | null; plan: string | null; openLeads: number; serviceAreas: string[];
  status: AccountStatus; reason: string | null; blockOffers: boolean; docs: DocCheck[]; stops: string[];
};
export type HistoryRow = { id: string; at: string; installerId: string; installer: string; who: string; what: string; reason: string | null };
export type Note = { id: string; kind: "note" | "complaint" | "message"; body: string; customer: string | null; status: string; outcome: string | null; by: string; at: string; resolvedBy: string | null; resolvedAt: string | null };
export type InstallerDetail = {
  firstName: string; lastName: string; invitePending: boolean; ownsBusiness: boolean;
  business: { name: string; abn: string | null; phone: string | null; email: string | null; address: string | null } | null;
  files: { id: string; label: string; fileUrl: string | null; fileName: string | null; number: string | null; expiresAt: string | null; addedAt: string }[];
  notes: Note[];
  crew: { id: string; name: string; email: string; role: string; status: string; training?: { done: number; of: number } | null; licences: { id: string; kind: string; expiresAt: string | null; state: "valid" | "expiring" | "expired" | "no_expiry" }[] }[];
  history: HistoryRow[];
};
export type AccountAction = "approve" | "decline" | "suspend" | "reactivate" | "close";
export type Filter = "all" | "attention" | AccountStatus;

export const STATUS_LABEL: Record<AccountStatus, string> = { ACTIVE: "Active", WAITING: "Waiting for approval", SUSPENDED: "Suspended", CLOSED: "Closed" };

/** What staff can do from each status. */
export const ACTIONS: Record<AccountStatus, AccountAction[]> = {
  ACTIVE: ["suspend", "close"],
  WAITING: ["approve", "decline"],
  SUSPENDED: ["reactivate", "close"],
  CLOSED: ["reactivate"],
};

export const needsAttention = (i: InstallerAccount) =>
  i.status === "WAITING" || i.status === "SUSPENDED" || (i.status === "ACTIVE" && !i.worksFor && i.docs.some((d) => d.status !== "valid"));

/** Training is optional, so this only reports it. */
export const trainingText = (t: { done: number; of: number }) => `Training: ${t.done === 0 ? "not started" : t.done >= t.of ? "finished" : `${t.done} of ${t.of} lessons`}`;

/** What went to the owner when someone left a team, as a sentence to add on. */
export function movedText(moved: { jobs: number; bookings: number } | null | undefined, to: string): string {
  const n = (x: number, what: string) => (x ? `${x} ${what}${x === 1 ? "" : "s"}` : "");
  const parts = [n(moved?.jobs ?? 0, "job"), n(moved?.bookings ?? 0, "booking")].filter(Boolean);
  return parts.length ? ` ${parts.join(" and ")} moved to ${to}.` : "";
}

const digits = (s: string) => s.replace(/\D/g, "");

export function filterInstallers(list: InstallerAccount[], search: string, filter: Filter): InstallerAccount[] {
  const q = search.trim().toLowerCase();
  const n = digits(q);
  return list.filter((i) => {
    if (filter === "attention" ? !needsAttention(i) : filter !== "all" && i.status !== filter) return false;
    if (!q) return true;
    if ([i.name, i.businessName, i.email, i.address, ...i.serviceAreas].some((v) => v?.toLowerCase().includes(q))) return true;
    return n.length >= 4 && digits(i.phone ?? "").includes(n);
  });
}

export function docsSummary(docs: DocCheck[]): { label: string; tone: "good" | "warn" | "bad" } {
  const n = (s: DocCheck["status"]) => docs.filter((d) => d.status === s).length;
  if (n("expired")) return { label: `${n("expired")} expired`, tone: "bad" };
  if (n("missing")) return { label: `${n("missing")} missing`, tone: "bad" };
  if (n("expiring")) return { label: "Expiring soon", tone: "warn" };
  return { label: "Current", tone: "good" };
}
