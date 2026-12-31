"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { cc, phoneFmt, when, type FollowUp } from "@/components/contact-centre/api";
import { useLive } from "@/components/installer/live/useLive";
import { Modal } from "@/components/jobs/ui";
import { fetchInstallerAppointments, type InstallerAppointment } from "@/lib/installers/appointments";
import { daysLate, daysQuiet, dialable, doubledUp, groupWork, recordHref, WORK_LISTS } from "@/lib/installers/daily-work";
import { fetchAllInstallerLeads, fetchInstallerLeads, type InstallerLeadSummary } from "@/lib/installers/leads";
import { ComplianceBanner } from "@/components/compliance/NeedsAttention";
import { TrainingCard } from "@/components/installer/training/TrainingCard";
import { AddLeadModal } from "./AddLeadModal";
import { Panel, field, primary, secondary } from "./ui";

const PAGE = 12;
const TZ = "Australia/Sydney";
const dayKey = (d: Date | string) => new Date(d).toLocaleDateString("en-CA", { timeZone: TZ });
const dateLabel = () => new Date().toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });
const noChange = () => () => {};
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit", timeZone: TZ });
const quiet = (n: number) => (n === 0 ? "Today" : n === 1 ? "1 day ago" : `${n} days ago`);

type Overview = { todo: { offersWaiting: number; documentsToFix: number; quotesExpiringThisWeek: number; licencesExpiring: number } };
type OnSiteJob = { leadId: string; customer: string; address: string | null; signed: Record<string, boolean>; photos: number; commissioningComplete: boolean };

/** Today: what is on, what to do next, and the buttons an installer reaches for all day. Real records only. */
export function TodayPage() {
  const router = useRouter();
  const [leads, setLeads] = useState<InstallerLeadSummary[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [adding, setAdding] = useState(false);
  const [finding, setFinding] = useState(false);
  // Set in the browser: this page is built ahead of time, so a date worked out then would be the build day.
  const today = useSyncExternalStore(noChange, dateLabel, () => "");
  const [allTasks, setAllTasks] = useState(false);
  const [visits, setVisits] = useState<InstallerAppointment[] | null>(null);
  const [tasks, setTasks] = useState<FollowUp[] | null>(null);
  const [tasksError, setTasksError] = useState(false);
  const overview = useLive<Overview>("/api/installers/reports/overview");
  const onSite = useLive<OnSiteJob[]>("/api/installers/job-paperwork/crew/jobs");

  const loadTasks = useCallback(() => {
    // The server lists every open follow-up; keep the ones due by the end of today.
    cc("installers").followUps({ status: "OPEN", pageSize: 100 }).then(
      (r) => (setTasksError(false), setTasks(r.tasks.filter((t) => t.status === "OPEN" && dayKey(t.dueAt) <= dayKey(new Date())))),
      () => setTasksError(true),
    );
  }, []);

  useEffect(() => {
    fetchAllInstallerLeads().then(
      (r) => (setLeads(r.leads), setTotal(r.total)),
      (e: unknown) => setError(e instanceof Error ? e.message : "Couldn't load your work"),
    );
    const now = Date.now();
    fetchInstallerAppointments({ limit: 100, status: "SCHEDULED", startFrom: new Date(now - 864e5).toISOString(), startTo: new Date(now + 864e5).toISOString() }).then(
      (a) => setVisits(a.filter((x) => dayKey(x.startAt) === dayKey(new Date())).sort((x, y) => x.startAt.localeCompare(y.startAt))),
      () => setVisits([]),
    );
    loadTasks();
  }, [loadTasks]);

  const work = useMemo(() => groupWork(leads ?? []), [leads]);
  const doubles = useMemo(() => doubledUp(leads ?? []), [leads]);
  const list = WORK_LISTS.find((w) => w.stage === stage) ?? WORK_LISTS.find((w) => work[w.stage]!.length) ?? WORK_LISTS[0]!;
  const rows = work[list.stage]!;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const at = Math.min(page, pages - 1);
  const alerts = overview.data
    ? ([
        [overview.data.todo.offersWaiting, ["job offer to answer", "job offers to answer"], "/installers/dashboard/job-offers"],
        [overview.data.todo.documentsToFix, ["document to fix", "documents to fix"], "/installers/dashboard/handover-packs"],
        [overview.data.todo.quotesExpiringThisWeek, ["quote expiring this week", "quotes expiring this week"], "/installers/dashboard/quotes"],
        [overview.data.todo.licencesExpiring, ["licence to renew", "licences to renew"], "/installers/dashboard/crew"],
      ] as [number, [string, string], string][]).filter(([n]) => n > 0).map(([n, [one, many], href]) => [n, n === 1 ? one : many, href] as const)
    : [];

  return (
    <div className="min-h-screen bg-[#F4F6FA] px-4 py-5 pb-14 text-[#0F172A] sm:px-8">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="m-0 font-source-sans text-[32px] font-bold leading-tight">Today</h1>
            <p className="m-0 mt-0.5 text-[15px] text-[#475569]">{today || "\u00a0"}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primary} onClick={() => setAdding(true)}>Add lead</button>
            <button type="button" className={secondary} onClick={() => setFinding(true)}>Upload documents</button>
            <Link className={secondary} href="/installers/dashboard/schedule">Schedule</Link>
            <Link className={secondary} href="/installers/dashboard/crew#add-person">Add crew</Link>
          </div>
        </div>

        <ComplianceBanner />

        <TrainingCard />

        {alerts.length ? (
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Needs attention">
            {alerts.map(([n, l, href]) => (
              <li key={l}><Link href={href} className="inline-flex min-h-11 items-center gap-2 rounded-[9px] border border-[#F5C77E] bg-[#FFFBEB] px-3.5 text-[14px] font-semibold text-[#78350F] no-underline"><b className="text-[17px]">{n}</b>{l}</Link></li>
            ))}
          </ul>
        ) : null}

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_330px]">
          <Panel title="Your work" note={leads && total > leads.length ? `Showing the newest ${leads.length} of ${total} leads.` : "New leads show the newest first. Other lists show the ones left longest first."}>
            {error ? <p role="alert" className="m-0 text-[14px] text-[#B42318]">{error}</p> : !leads ? <p className="m-0 text-[14px] text-[#5B6B80]">Loading…</p> : (
              <>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Work lists">
                  {WORK_LISTS.map((w) => {
                    const on = w.stage === list.stage;
                    return (
                      <button key={w.stage} type="button" aria-pressed={on} onClick={() => (setStage(w.stage), setPage(0))}
                        className={`inline-flex min-h-11 items-center gap-2 rounded-[9px] border px-3 text-[14px] font-semibold ${on ? "border-[#0B1A2E] bg-[#0B1A2E] text-white" : "border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#64748B]"}`}>
                        {w.label} <span className={on ? "text-[#FFD23F]" : "text-[#5B6B80]"}>{work[w.stage]!.length}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="m-0 mt-4 text-[14.5px] font-semibold text-[#334155]">{list.next}</p>
                {rows.length === 0 ? <p className="m-0 mt-2 text-[14px] text-[#5B6B80]">Nothing in this list.</p> : (
                  <ul className="m-0 mt-2 list-none p-0">
                    {rows.slice(at * PAGE, at * PAGE + PAGE).map((l) => {
                      const phone = dialable(l.customerPhone);
                      return (
                        <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[#EEF2F6] py-2.5">
                          <div className="min-w-0 flex-[1_1_220px]" data-clarity-mask="true">
                            <Link href={recordHref(l.id, list.tab)} className="text-[15px] font-bold text-[#0B4A7A] no-underline hover:underline">{l.customerName}</Link>
                            <span className="block text-[13.5px] text-[#5B6B80]">{[l.address || "No address yet", l.address ? null : phone ? phoneFmt(l.customerPhone!) : l.customerEmail].filter(Boolean).join(" · ")}</span>
                            {l.spamSuggestion?.length ? <span className="mt-1 mr-1.5 inline-block rounded-[6px] bg-[#FEF3C7] px-1.5 py-0.5 text-[12.5px] font-semibold text-[#92400E]" title={l.spamSuggestion.join(", ")}>Looks like spam</span> : null}
                            {doubles.has(l.id) ? <Link href={recordHref(doubles.get(l.id)!)} title="Open the other entry" className="mt-1 inline-block rounded-[6px] bg-[#EEF1F7] px-1.5 py-0.5 text-[12.5px] font-semibold text-[#39445A] no-underline hover:underline">Entered more than once</Link> : null}
                          </div>
                          <span className="text-[13px] text-[#5B6B80]">{quiet(daysQuiet(l))}</span>
                          {phone ? <a className={secondary} href={`tel:${phone}`} aria-label={`Call ${l.customerName}`}>Call</a> : l.customerEmail ? <a className={secondary} href={`mailto:${l.customerEmail}`} aria-label={`Email ${l.customerName}`}>Email</a> : null}
                          <Link className={secondary} href={recordHref(l.id, list.tab)} aria-label={`Open ${l.customerName}`}>Open</Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {pages > 1 ? (
                  <div className="mt-3 flex items-center justify-end gap-2 text-[14px] text-[#475569]">
                    <span>{at * PAGE + 1} to {Math.min(rows.length, (at + 1) * PAGE)} of {rows.length}</span>
                    <button type="button" className={secondary} disabled={at === 0} onClick={() => setPage(at - 1)}>Previous</button>
                    <button type="button" className={secondary} disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>Next</button>
                  </div>
                ) : null}
              </>
            )}
          </Panel>

          <div className="flex flex-col gap-4">
            <Panel title="Booked today" aside={<Link href="/installers/dashboard/schedule" className="text-[14px] font-semibold text-[#0B4A7A]">Schedule</Link>}>
              {!visits ? <p className="m-0 text-[14px] text-[#5B6B80]">Loading…</p> : visits.length === 0 ? <p className="m-0 text-[14px] text-[#5B6B80]">Nothing booked today.</p> : (
                <ul className="m-0 list-none p-0">
                  {visits.map((v) => (
                    <li key={v.id} className="flex gap-3 border-t border-[#EEF2F6] py-2.5 text-[14px]">
                      <b className="w-[72px] shrink-0">{clock(v.startAt)}</b>
                      <span className="min-w-0">{v.leadId ? <Link href={recordHref(v.leadId, "documents")} className="font-semibold text-[#0B4A7A]">{v.lead?.customerName ?? v.title}</Link> : <b>{v.title}</b>}{v.lead ? <span className="block text-[13px] text-[#5B6B80]">{v.title}</span> : null}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel title={tasks?.length ? `Follow-ups due (${tasks.length})` : "Follow-ups due"}>
              {tasksError ? <p role="alert" className="m-0 text-[14px] text-[#B42318]">Your follow-ups didn&apos;t load. <button type="button" className="min-h-11 font-bold underline" onClick={loadTasks}>Try again</button></p> : null}
              {!tasks ? (tasksError ? null : <p className="m-0 text-[14px] text-[#5B6B80]">Loading…</p>) : tasks.length === 0 ? <p className="m-0 text-[14px] text-[#5B6B80]">None due. Book one from a customer&apos;s record.</p> : (
                <ul className="m-0 list-none p-0">
                  {(allTasks ? tasks : tasks.slice(0, 8)).map((t) => (
                    <li key={t.id} className="flex items-center gap-2 border-t border-[#EEF2F6] py-2.5 text-[14px]">
                      <span className="min-w-0 flex-1">{t.leadId ? <Link href={recordHref(t.leadId)} className="font-semibold text-[#0B4A7A]">{t.customer?.name ?? t.title}</Link> : <b>{t.title}</b>}<span className="block text-[13px] text-[#5B6B80]">{t.title}, {daysLate(t.dueAt) ? <b className="font-semibold text-[#B42318]">{daysLate(t.dueAt)} day{daysLate(t.dueAt) === 1 ? "" : "s"} late</b> : when(t.dueAt)}</span></span>
                      <button type="button" className={secondary} onClick={() => void cc("installers").setFollowUp(t.id, { status: "DONE" }).then(loadTasks, loadTasks)} aria-label={`Done: ${t.title}`}>Done</button>
                    </li>
                  ))}
                </ul>
              )}
              {tasks && tasks.length > 8 ? <button type="button" className={`${secondary} mt-3`} onClick={() => setAllTasks(!allTasks)}>{allTasks ? "Show fewer" : `Show all ${tasks.length}`}</button> : null}
            </Panel>
            <Panel title="Installs in progress" aside={<Link href="/installers/dashboard/on-site" className="text-[14px] font-semibold text-[#0B4A7A]">On site</Link>}>
              {onSite.error ? <p className="m-0 text-[14px] text-[#5B6B80]">{onSite.error}</p> : !onSite.data ? <p className="m-0 text-[14px] text-[#5B6B80]">Loading…</p> : onSite.data.length === 0 ? <p className="m-0 text-[14px] text-[#5B6B80]">No installs in progress.</p> : (
                <ul className="m-0 list-none p-0">
                  {onSite.data.slice(0, 8).map((j) => (
                    <li key={j.leadId} className="border-t border-[#EEF2F6] py-2.5 text-[14px]">
                      <Link href={`/installers/dashboard/on-site?job=${encodeURIComponent(j.leadId)}`} className="font-semibold text-[#0B4A7A]">{j.customer}</Link>
                      <span className="block text-[13px] text-[#5B6B80]">{j.signed.swms && j.signed.risk ? "Safety signed" : "Safety not signed"}, {j.photos} photo{j.photos === 1 ? "" : "s"}, {j.commissioningComplete ? "commissioned" : "not commissioned"}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      </div>
      {adding ? <AddLeadModal onClose={() => setAdding(false)} onAdded={(id) => router.push(recordHref(id))} /> : null}
      {finding ? <FindSite onClose={() => setFinding(false)} onPick={(id) => router.push(recordHref(id, "documents"))} /> : null}
    </div>
  );
}

/** Which site are the documents for? Searches every lead by name, phone, email or address. */
function FindSite({ onClose, onPick }: { onClose: () => void; onPick: (leadId: string) => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<InstallerLeadSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      fetchInstallerLeads({ page: 1, limit: 8, search: q.trim() || undefined }).then(
        (r) => live && (setHits(r.leads), setError(null)),
        (e: unknown) => live && setError(e instanceof Error ? e.message : "The search didn't work"),
      );
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);
  return (
    <Modal title="Which site are the documents for?" onClose={onClose}>
      <input autoFocus type="search" aria-label="Find a customer or site" className={field} placeholder="Name, phone, email or address" value={q} onChange={(e) => setQ(e.target.value)} />
      {error ? <p role="alert" className="mb-0 mt-3 text-[14px] text-[#B42318]">{error}</p> : null}
      <ul className="m-0 mt-3 list-none p-0" data-clarity-mask="true">
        {(hits ?? []).map((l) => (
          <li key={l.id}>
            <button type="button" onClick={() => onPick(l.id)} className="block min-h-14 w-full border-t border-[#EEF2F6] px-1 py-2 text-left hover:bg-[#F4F8FD]">
              <b className="text-[15px] text-[#0B4A7A]">{l.customerName}</b>
              <span className="block text-[13.5px] text-[#5B6B80]">{l.address || l.customerPhone || "No address yet"}</span>
            </button>
          </li>
        ))}
      </ul>
      {hits && !hits.length ? <p className="m-0 mt-2 text-[14px] text-[#5B6B80]">No customer matches. Try a shorter word.</p> : null}
    </Modal>
  );
}
