"use client";

import Link from "next/link";
import { Kpi, LiveShell, State } from "./Shell";
import { money, useLive } from "./useLive";
import { figure } from "@/components/shared/DrillFigure";

type O = {
  todo: { offersWaiting: number; documentsToFix: number; quotesExpiringThisWeek: number; licencesExpiring: number };
  week: { quotesAccepted: number; depositsPaid: number; soldCents: number };
  jobs: { open: number; installing: number; installingNames: { leadId: string; customerName: string }[] };
  reviews: { count: number; average: number | null };
  records?: { soldThisWeek: string[]; depositsThisWeek: string[]; openJobs: string[]; installing: string[] };
};

/** Home overview on real data: what needs doing today and how this week went. */
export function OverviewLive() {
  const { data, error } = useLive<O>("/api/installers/reports/overview");
  const todo = data
    ? [
        [data.todo.offersWaiting, "job offers waiting", "/installers/dashboard/job-offers"],
        [data.todo.documentsToFix, "documents need fixing", "/installers/dashboard/handover-packs"],
        [data.todo.quotesExpiringThisWeek, "quotes expire this week", "/installers/dashboard/quotes"],
        [data.todo.licencesExpiring, "licences expiring or expired", "/installers/dashboard/crew"],
      ].filter(([n]) => (n as number) > 0)
    : [];
  return (
    <LiveShell eyebrow="Home" title="Overview" intro="What needs doing today and how this week went, from your real jobs and quotes.">
      <State error={error} loading={!data && !error} />
      {data && (
        <>
          <section className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
            <h2 className="m-0 text-[15px] font-bold">To do</h2>
            {todo.length === 0 ? (
              <p className="m-0 mt-2 text-[13px] text-[#047857]">Nothing waiting on you right now.</p>
            ) : (
              <ul className="m-0 mt-2 flex list-none flex-wrap gap-2 p-0">
                {todo.map(([n, label, href]) => (
                  <li key={label as string}>
                    <Link href={href as string} className="inline-flex items-center gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[13px] font-semibold text-[#78350F] no-underline">
                      <b className="text-[16px]">{n as number}</b> {label as string}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi k="Sold this week" v={money(data.week.soldCents)} s={`${data.week.quotesAccepted} quotes accepted`} drill={figure("Sold this week", money(data.week.soldCents), "Quotes accepted in the last 7 days.", "quote", data.records?.soldThisWeek)} />
            <Kpi k="Deposits paid this week" v={String(data.week.depositsPaid)} drill={figure("Deposits paid this week", String(data.week.depositsPaid), "Quotes whose deposit was paid in the last 7 days.", "quote", data.records?.depositsThisWeek)} />
            <Kpi k="Open jobs" v={String(data.jobs.open)} s={`${data.jobs.installing} being installed`} drill={figure("Open jobs", String(data.jobs.open), "Your jobs that aren’t lost, at any step.", "lead", data.records?.openJobs)} />
            <Kpi k="Reviews" v={data.reviews.average != null ? `${data.reviews.average} ★` : "—"} s={`${data.reviews.count} so far`} />
          </div>
          {data.jobs.installingNames.length > 0 && (
            <section className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
              <h2 className="m-0 text-[15px] font-bold">Being installed</h2>
              <ul className="m-0 mt-2 flex list-none flex-wrap gap-2 p-0">
                {data.jobs.installingNames.map((j) => (
                  <li key={j.leadId}>
                    <Link href={`/installers/dashboard/customers/record/${j.leadId}`} className="rounded-lg bg-[#EEF1F7] px-3 py-1.5 text-[13px] font-semibold no-underline">{j.customerName}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <p className="m-0 text-[12.5px] text-[#5A6478]">
            More detail: <Link href="/installers/dashboard/sales">Sales dashboard</Link> · <Link href="/installers/dashboard/activity">Activity log</Link>
          </p>
        </>
      )}
    </LiveShell>
  );
}
