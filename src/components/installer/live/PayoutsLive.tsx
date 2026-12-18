"use client";

import Link from "next/link";
import { RctisLive } from "./RctisLive";
import { Kpi, LiveShell, State } from "./Shell";
import { day, money, useLive } from "./useLive";
import { figure } from "@/components/shared/DrillFigure";

type P = {
  totals: { paidOutMinor: number; waitingMinor: number };
  paid: { paymentId: string; reference: string; customer: string; description: string; amountMinor: number; paidAt: string; note: string | null; releasedBy: string | null }[];
  waiting: { paymentId: string; reference: string; customer: string; description: string; amountMinor: number; receivedAt: string }[];
};

/** Payouts & RCTIs on real data: what EasyLink has paid you and what's still to come. */
export function PayoutsLive() {
  const { data, error } = useLive<P>("/api/installers/transactions/payouts");
  return (
    <LiveShell eyebrow="EasyLink Jobs" title="Payouts & RCTIs" intro="What EasyLink has paid out to you, and paid jobs still waiting for a payout. EasyLink Ops releases every payout, and an RCTI is issued for each one.">
      <State error={error} loading={!data && !error} />
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Kpi k="Paid out to you" v={money(data.totals.paidOutMinor)} s={`${data.paid.length} payouts`} drill={figure("Paid out to you", money(data.totals.paidOutMinor), "Customer payments EasyLink has paid out to you. Open one for its payout and RCTI.", "payment", data.paid.map((p) => p.paymentId))} />
            <Kpi k="Waiting for a payout" v={money(data.totals.waitingMinor)} s={`${data.waiting.length} paid jobs`} tone={data.waiting.length ? "warn" : undefined} drill={figure("Waiting for a payout", money(data.totals.waitingMinor), "Paid jobs EasyLink hasn’t paid out to you yet.", "payment", data.waiting.map((w) => w.paymentId))} />
          </div>
          {[
            ["Waiting for a payout", data.waiting.map((w) => [w.reference, w.customer, w.description, money(w.amountMinor), `Received ${day(w.receivedAt)}`, "—", w.paymentId])],
            ["Paid out", data.paid.map((p) => [p.reference, p.customer, p.note ?? p.description, money(p.amountMinor), `Paid ${day(p.paidAt)}`, p.releasedBy ?? "EasyLink Ops", p.paymentId])],
          ].map(([title, rows]) => (
            <section key={title as string} className="rounded-2xl border border-[#DCE2EE] bg-white">
              <h2 className="m-0 px-4 pt-3 text-[15px] font-bold">{title as string}</h2>
              {(rows as string[][]).length === 0 ? (
                <p className="px-4 py-3 text-[13px] text-[#5A6478]">Nothing here yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="mt-2 w-full min-w-[760px] border-collapse text-[13px]">
                    <tbody>
                      {(rows as string[][]).map((r) => (
                        <tr key={r[0]} className="border-t border-[#EEF1F7]">
                          <th scope="row" className="px-4 py-2 text-left">{r[0]}</th>
                          <td className="px-3 py-2">{r[1]}</td>
                          <td className="px-3 py-2 text-[#5A6478]">{r[2]}</td>
                          <td className="px-3 py-2 font-bold">{r[3]}</td>
                          <td className="px-3 py-2">{r[4]}</td>
                          <td className="px-3 py-2">{r[5]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}
          <RctisLive />
          <p className="m-0 text-[12.5px] text-[#5A6478]">Every payment and its trail: <Link href="/installers/dashboard/transactions">Transactions &amp; audit</Link></p>
        </>
      )}
    </LiveShell>
  );
}
