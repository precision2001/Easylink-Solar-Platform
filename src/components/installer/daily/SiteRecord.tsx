"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CopyBookingLinkButton } from "@/components/booking/CopyBookingLinkButton";
import { cc, phoneFmt, type CustomerRecord } from "@/components/contact-centre/api";
import { CustomerProposal } from "@/components/contact-centre/CustomerProposal";
import { CustomerRecordView } from "@/components/contact-centre/CustomerRecord";
import { JobAiChecks } from "@/components/installer/ai-checks/JobAiChecks";
import { JobPaperwork } from "@/components/installer/job-paperwork/JobPaperwork";
import { JobSubmissions } from "@/components/installer/job-paperwork/JobSubmissions";
import { JobAiDecisions } from "@/components/installer/live/JobAiDecisions";
import { MeterChangePanel } from "@/components/power-bills/MeterChangePanel";
import { PowerBillCard } from "@/components/power-bills/PowerBillCard";
import { TechnicalSection } from "@/components/technical/TechnicalSection";
import { asRecordTab, dialable, recordHref, workListFor, type RecordTab } from "@/lib/installers/daily-work";
import { fetchInstallerLeadDetail, INSTALLER_LEAD_STATUSES, patchInstallerLead, type InstallerLeadStatus, type InstallerLeadSummary } from "@/lib/installers/leads";
import { AssignPanel } from "@/components/installer/leads/AssignPanel";
import { SiteDocuments } from "./SiteDocuments";
import { Labelled, LEAD_SOURCES, Panel, PROJECT_TYPES, field, primary, secondary } from "./ui";

const TABS: [RecordTab, string][] = [
  ["activity", "Activity and notes"],
  ["details", "Details"],
  ["documents", "Documents"],
  ["quote", "Design and quote"],
  ["install", "Install"],
];

/**
 * One customer's site, as a place to work: contact buttons and the next step
 * at the top, then a tab for each kind of job. The tab is in the link, so
 * other pages can open the right one (?tab=documents).
 */
export function SiteRecord({ leadId }: { leadId: string }) {
  const router = useRouter();
  const tab = asRecordTab(useSearchParams().get("tab"));
  const [lead, setLead] = useState<InstallerLeadSummary | null>(null);
  const [rec, setRec] = useState<CustomerRecord["lead"] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLead(await fetchInstallerLeadDetail(leadId));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't open this customer");
    }
    // Contact permissions. The page works without them, but then says so.
    cc("installers").record(leadId).then((r) => setRec(r.lead), () => undefined);
  }, [leadId]);
  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  const go = (t: RecordTab) => router.replace(recordHref(leadId, t), { scroll: false });

  if (error) return <p role="alert" className="m-0 rounded-[10px] bg-[#FEE2E2] px-4 py-3 text-[14px] text-[#7F1D1D]">{error}</p>;
  if (!lead) return <p className="m-0 text-[14px] text-[#5B6B80]">Loading…</p>;

  const phone = dialable(lead.customerPhone);
  const lost = lead.status === "LOST";
  const work = lost ? null : workListFor(lead.stage);

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-[14px] border border-[#E3E8EF] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,.05)] sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0" data-clarity-mask="true">
            <h1 className="m-0 font-source-sans text-[28px] font-bold leading-tight text-[#0F172A]">{lead.customerName}</h1>
            <p className="m-0 mt-1 text-[15px] text-[#475569]">{lead.address || "No address yet"}</p>
            <p className="m-0 text-[15px] text-[#475569]">{[phoneFmt(lead.customerPhone), lead.customerEmail].filter(Boolean).join(" · ") || "No phone or email yet"}</p>
            {rec && (!rec.consent.calls || !rec.consent.sms || !rec.consent.email) ? (
              <p className="m-0 mt-1 text-[14px] font-semibold text-[#B42318]">Asked not to get {[!rec.consent.calls && "calls", !rec.consent.sms && "texts", !rec.consent.email && "emails"].filter(Boolean).join(" or ")}</p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            {phone && rec?.consent.calls !== false ? <a className={secondary} href={`tel:${phone}`}>Call</a> : null}
            {phone && rec?.consent.sms !== false ? <a className={secondary} href={`sms:${phone}`}>Text</a> : null}
            {lead.customerEmail && rec?.consent.email !== false ? <a className={secondary} href={`mailto:${lead.customerEmail}`}>Email</a> : null}
            {lead.address ? <a className={secondary} target="_blank" rel="noopener" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(lead.address)}`}>Directions</a> : null}
            <CopyBookingLinkButton portal="installer" leadId={leadId} />
          </div>
        </div>
        {work || lost ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[10px] bg-[#F4F6FA] px-4 py-3">
            <p className="m-0 text-[15px] text-[#0F172A]"><b>{lost ? "This lead is lost." : "Next step:"}</b> {lost ? "Change its status in Details to open it again." : work!.next}</p>
            {work && work.tab !== "activity" && work.tab !== tab ? <button type="button" className={primary} onClick={() => go(work.tab)}>{TABS.find(([k]) => k === work.tab)![1]}</button> : null}
          </div>
        ) : null}
      </section>

      <nav aria-label="Customer record" className="-mx-4 overflow-x-auto border-b border-[#DCE2EE] px-4 sm:mx-0 sm:px-0">
        <div className="flex w-max gap-1">
          {TABS.map(([k, l]) => (
            <Link key={k} href={recordHref(leadId, k)} replace scroll={false} aria-current={tab === k ? "page" : undefined}
              className={`inline-flex min-h-11 items-center border-b-[3px] px-3.5 text-[15px] font-semibold no-underline ${tab === k ? "border-[#F68A0A] text-[#0F172A]" : "border-transparent text-[#475569] hover:text-[#0F172A]"}`}>
              {l}
            </Link>
          ))}
        </div>
      </nav>

      {tab === "activity" ? (
        <>
          <CustomerRecordView portal="installers" leadId={leadId} activityOnly />
          <JobAiDecisions leadId={leadId} />
        </>
      ) : null}
      {tab === "details" ? (
        <>
          <Details key={lead.updatedAt} lead={lead} onSaved={load} />
          <Panel title="Assign">
            <AssignPanel key={lead.assignedToId ?? ""} leadId={leadId} customerName={lead.customerName} assignedToId={lead.assignedToId ?? null} onAssigned={load} onHandedOver={() => router.push("/installers/dashboard/leads")} />
          </Panel>
        </>
      ) : null}
      {tab === "documents" ? (
        <>
          <SiteDocuments leadId={leadId} customerId={lead.design?.userId ?? null} email={lead.customerEmail ?? null} onLinked={() => void load()} />
          <PowerBillCard portal="installer" leadId={leadId} />
          <JobAiChecks leadId={leadId} />
        </>
      ) : null}
      {tab === "quote" ? (
        <>
          <CustomerProposal portal="installers" leadId={leadId} lead={{ name: lead.customerName, email: lead.customerEmail ?? null, phone: lead.customerPhone ?? null, address: lead.address ?? null }} />
          <TechnicalSection portal="installers" leadId={leadId} />
        </>
      ) : null}
      {tab === "install" ? (
        <>
          <Panel title="On site" note="Safety sign-off, photos, serial numbers and commissioning, set out for a phone.">
            <Link className={secondary} href={`/installers/dashboard/on-site?job=${encodeURIComponent(leadId)}`}>Open the phone page</Link>
          </Panel>
          <JobPaperwork leadId={leadId} />
          <JobSubmissions leadId={leadId} />
          <MeterChangePanel portal="installer" leadId={leadId} />
        </>
      ) : null}
    </div>
  );
}

/** Contact details and lead status, editable. Only what changed is sent. */
function Details({ lead, onSaved }: { lead: InstallerLeadSummary; onSaved: () => Promise<void> }) {
  const start = {
    customerName: lead.customerName,
    customerPhone: lead.customerPhone ?? "",
    customerEmail: lead.customerEmail ?? "",
    address: lead.address ?? "",
    source: lead.source ?? "",
    projectType: lead.projectType ?? "",
    status: lead.status,
    notes: lead.notes ?? "",
  };
  const [f, setF] = useState(start);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (k: keyof typeof start) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const changed = (Object.keys(start) as (keyof typeof start)[]).filter((k) => f[k] !== start[k]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const body: Record<string, string | null> = {};
      for (const k of changed) body[k] = k === "projectType" ? f[k] || null : f[k].trim();
      if (body.customerEmail === "") throw new Error("An email can be changed but not removed.");
      if (body.customerName === "") throw new Error("The customer needs a name.");
      await patchInstallerLead(lead.id, body as Parameters<typeof patchInstallerLead>[1]);
      setMsg({ ok: true, text: "Saved." });
      await onSaved();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "That didn't save" });
    } finally {
      setBusy(false);
    }
  }

  const sources = f.source && !LEAD_SOURCES.includes(f.source) ? [f.source, ...LEAD_SOURCES] : LEAD_SOURCES;
  return (
    <Panel title="Customer details">
      <form onSubmit={(e) => void save(e)} className="grid gap-3.5" data-clarity-mask="true">
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Labelled label="Name"><input className={field} value={f.customerName} onChange={set("customerName")} /></Labelled>
          <Labelled label="Mobile or phone"><input className={field} type="tel" value={f.customerPhone} onChange={set("customerPhone")} /></Labelled>
          <Labelled label="Email"><input className={field} type="email" value={f.customerEmail} onChange={set("customerEmail")} /></Labelled>
          <Labelled label="Site address"><input className={field} value={f.address} onChange={set("address")} /></Labelled>
          <Labelled label="What they want">
            <select className={field} value={f.projectType} onChange={set("projectType")}>
              <option value="">Not sure yet</option>
              {PROJECT_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Labelled>
          <Labelled label="Where they came from">
            <select className={field} value={f.source} onChange={set("source")}>
              {f.source ? null : <option value="">Not recorded</option>}
              {sources.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Labelled>
          <Labelled label="Lead status">
            <select className={field} value={f.status} onChange={set("status")}>
              {(INSTALLER_LEAD_STATUSES as readonly InstallerLeadStatus[]).map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
            </select>
          </Labelled>
        </div>
        <Labelled label="Lead notes" hint="Dated notes go in Activity and notes.">
          <textarea className={`${field} h-auto min-h-24 py-2`} rows={4} value={f.notes} onChange={set("notes")} />
        </Labelled>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className={primary} disabled={busy || !changed.length}>{busy ? "Saving…" : "Save changes"}</button>
          <span role="status" className={`text-[14px] font-semibold ${msg?.ok ? "text-[#166534]" : "text-[#B42318]"}`}>{msg?.text}</span>
        </div>
      </form>
    </Panel>
  );
}

export const statusLabel = (s: string) => {
  const t = s.replaceAll("_", " ").toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
};
