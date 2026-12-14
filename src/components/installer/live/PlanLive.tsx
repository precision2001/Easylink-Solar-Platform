"use client";

import Link from "next/link";
import { Kpi, LiveShell, State } from "./Shell";
import { day, useLive } from "./useLive";

type Plans = { gstRate: number; plans: { level: string; name: string; options: { designs: number; priceMonthly: number }[] }[] };
type Mine = { level: string; designs: number; priceMonthly: number; status: string; trialEndsAt: string | null; currentPeriodEnd: string | null; promoCode: string | null } | null;
type Usage = { periodStart: string; designsUsed: number; designsIncluded: number };

const LEVEL: Record<string, string> = { standard: "Standard", pro: "Pro", elite: "Elite" };
const STATUS: Record<string, string> = { TRIALING: "Free trial", ACTIVE: "Active", PAST_DUE: "Payment overdue", PENDING: "Waiting for payment", CANCELLED: "Cancelled" };
const WHAT: Record<string, string> = {
  standard: "EasyLink jobs: job offers, handover packs, payouts and RCTIs, your team and documents.",
  pro: "Everything in Standard, plus your own customers, leads and quotes, the customer portal, equipment and the designer on your website.",
  elite: "Everything in Pro, plus your phone line, contact centre, inbox, campaigns and AI agents.",
};
const aud = (n: number) => `$${n.toLocaleString("en-AU", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

/** Membership & plan on real data: your plan, what it costs, and this month's designs. */
export function PlanLive() {
  const plans = useLive<Plans>("/api/installers/memberships/plans");
  const mine = useLive<Mine>("/api/installers/memberships/mine");
  const usage = useLive<Usage>("/api/installers/memberships/usage");
  const gst = 1 + (plans.data?.gstRate ?? 0.1);
  const m = mine.data;
  const u = usage.data;
  const loading = !mine.settled && !mine.error;
  const noPlan = mine.settled && !mine.error && !m;

  return (
    <LiveShell eyebrow="Installer account" title="Membership & plan" intro="Your EasyLink plan, what it costs and how much of it you've used this month. Prices are monthly and exclude GST unless shown.">
      <State error={plans.error || mine.error} loading={loading} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi k="Your plan" v={!mine.settled || mine.error ? "—" : m ? `${LEVEL[m.level] ?? m.level} · ${m.designs.toLocaleString("en-AU")} designs` : "No plan yet"} s={m ? STATUS[m.status] ?? m.status : noPlan ? "Choose a plan to start" : undefined} tone={m?.status === "PAST_DUE" ? "warn" : undefined} />
        <Kpi k="Monthly price" v={m ? `${aud(m.priceMonthly)} + GST` : "—"} s={m ? `${aud(Math.round(m.priceMonthly * gst * 100) / 100)} inc GST${m.promoCode ? ` · code ${m.promoCode}` : ""}` : noPlan ? "Nothing to bill yet" : undefined} />
        <Kpi k="Designs this period" v={u ? `${u.designsUsed} of ${u.designsIncluded || "—"}` : "—"}
          s={u ? `Since ${day(u.periodStart)}${m?.currentPeriodEnd ? ` · renews ${day(m.currentPeriodEnd)}` : ""}${m?.trialEndsAt ? ` · trial ends ${day(m.trialEndsAt)}` : ""}` : undefined}
          tone={u && u.designsIncluded > 0 && u.designsUsed >= u.designsIncluded * 0.9 ? "warn" : undefined} />
      </div>
      {u && u.designsIncluded > 0 && (
        <div className="h-2 overflow-hidden rounded-full bg-[#E2E8F0]" role="progressbar" aria-valuemin={0} aria-valuemax={u.designsIncluded} aria-valuenow={u.designsUsed} aria-label="Designs used this period">
          <div className="h-full bg-[#1E3A8A]" style={{ width: `${Math.min(100, (u.designsUsed / u.designsIncluded) * 100)}%` }} />
        </div>
      )}
      {noPlan && (
        <div className="rounded-2xl border border-[#DCE2EE] bg-white px-4 py-4">
          <p className="m-0 text-[15px] font-semibold">You don&apos;t have a membership yet.</p>
          <p className="m-0 mt-1 text-[13.5px] text-[#39445A]">Choose a plan to start. The launch code AILAUNCH is a free first month, confirmed at checkout.</p>
          <Link href="/installers/checkout?level=standard&designs=30&code=AILAUNCH" className="mt-3 inline-flex min-h-[40px] items-center rounded-lg bg-[#1E3A8A] px-4 text-[14px] font-semibold text-white no-underline">
            Go to checkout
          </Link>
        </div>
      )}
      {plans.data && (
        <section aria-labelledby="plans-h" className="grid gap-3 md:grid-cols-3">
          <h2 id="plans-h" className="sr-only">Plans</h2>
          {plans.data.plans.map((p) => {
            const current = m?.level === p.level;
            return (
              <div key={p.level} className={`flex flex-col rounded-2xl border bg-white p-4 ${current ? "border-[#1E3A8A] ring-2 ring-[#1E3A8A]/15" : "border-[#DCE2EE]"}`}>
                <div className="flex items-baseline justify-between"><h3 className="m-0 text-[18px] font-bold">{p.name}</h3>{current && <span className="text-[12px] font-bold text-[#1E3A8A]">Your plan</span>}</div>
                <p className="m-0 mt-1 text-[13px] text-[#39445A]">{WHAT[p.level]}</p>
                <ul className="m-0 mt-3 list-none p-0 text-[13px]">
                  {p.options.map((o) => {
                    const here = current && m?.designs === o.designs;
                    return (
                      <li key={o.designs} className="flex items-center justify-between gap-2 border-t border-[#EEF1F7] py-2">
                        <span>{o.designs.toLocaleString("en-AU")} designs a month<br /><strong>{aud(o.priceMonthly)}</strong> + GST <span className="text-[#5A6478]">({aud(Math.round(o.priceMonthly * gst * 100) / 100)} inc GST)</span></span>
                        {here ? <span className="text-[12px] font-bold text-[#166534]">Current</span>
                          : m ? <span className="text-[12px] text-[#5A6478]">Ask EasyLink to switch</span>
                          : <Link className="rounded-lg border border-[#DCE2EE] px-2.5 py-1 text-[12.5px] font-semibold" href={`/installers/checkout?level=${p.level}&designs=${o.designs}`}>Choose</Link>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </section>
      )}
      <p className="m-0 text-[12.5px] text-[#5A6478]">Payments are taken by Stripe. To switch plans, cancel or change your card, <Link href="/contact-us" className="font-semibold text-[#1E3A8A] underline">contact EasyLink</Link>.</p>
    </LiveShell>
  );
}
