"use client";

import Link from "next/link";

/**
 * Installer Portal: How accounts connect. Who touches what across the customer
 * portal, this portal and EasyLink Operations, what EasyLink AI does, and what
 * always stays with a person. Static explainer; the links go to the live screens.
 */

type Row = { entity: string; ref?: string; customer: string; installer: [string, string?]; ops: string; ai: string; human: string };

const ROWS: Row[] = [
  { entity: "Customer", ref: "Lead", customer: "Own account, consent, payments", installer: ["Customers and pipeline", "/installers/dashboard/customers"], ops: "Support, complaints", ai: "Concierge, Sales, Receptionist", human: "Hardship and complaints" },
  { entity: "Your business and crew", customer: "Sees your ABN and accreditation", installer: ["Crew & accreditations", "/installers/dashboard/crew"], ops: "Marketplace approval checks", ai: "Matching uses crew and service areas", human: "Licence holders sign" },
  { entity: "Quote", ref: "Q-", customer: "Compares versions, accepts, pays the deposit you set", installer: ["Quotes", "/installers/dashboard/quotes"], ops: "—", ai: "Pricing, proposal follow-up", human: "No AI discounts" },
  { entity: "Job", ref: "19 steps", customer: "Timeline without internal steps", installer: ["Project workflow", "/installers/dashboard/project-workflow"], ops: "Permits, inspections", ai: "Ticks steps when their event happens", human: "Phase changes by you" },
  { entity: "Job offer", ref: "JO-", customer: "—", installer: ["Job offers", "/installers/dashboard/job-offers"], ops: "Creates and sends offers", ai: "Ranks who sees an offer", human: "Never accepted by AI" },
  { entity: "Job documents", customer: "Uploads bills and photos; signs the STC form", installer: ["Customer record", "/installers/dashboard/customers"], ops: "Reviews anything AI couldn't tick", ai: "Checks each document and ticks it", human: "Accept anyway, with a reason (logged)" },
  { entity: "STC pack", customer: "Signs the assignment form", installer: ["Customer record", "/installers/dashboard/customers"], ops: "Emails the pack to the STC partner", ai: "12 checks before it can be sent", human: "Claims submitted by a person" },
  { entity: "Money", ref: "Payments, RCTIs", customer: "Deposits and balances", installer: ["Transactions & audit", "/installers/dashboard/transactions"], ops: "Issues RCTIs and releases payouts", ai: "Matches payments to jobs", human: "Only people approve; only Ops releases money" },
  { entity: "Reviews", customer: "Asked 7 days after going live", installer: ["Reviews", "/installers/dashboard/reviews"], ops: "—", ai: "—", human: "Customers write them" },
  { entity: "Activity", customer: "—", installer: ["Activity log", "/installers/dashboard/activity"], ops: "Same log", ai: "Every AI action is recorded", human: "Entries can't be edited" },
];

export default function HowAccountsConnectPage() {
  return (
    <div className="min-h-screen bg-[#F4F6FA] px-6 py-6 pb-14">
      <div className="mx-auto flex max-w-[1180px] flex-col gap-4 text-[#0B1324]">
        <div>
          <div className="text-[12px] font-extrabold uppercase tracking-[.14em] text-[#5A6478]">Account</div>
          <h1 className="m-0 mt-1 text-[28px] font-bold tracking-tight">How accounts connect</h1>
          <p className="m-0 mt-1 max-w-[860px] text-[13.5px] leading-relaxed text-[#39445A]">
            Three portals share one record per job: the customer portal, this installer portal and EasyLink Operations. EasyLink AI prepares work on those records; a person approves anything that commits money, a licence or a customer.
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {[
            ["Customer portal", "Customer", "Designs their system, compares quotes, pays, signs forms and sees the job timeline.", "bg-white border-[#DCE2EE]"],
            ["Installer portal · you", "Your business", "Owner, sales, electricians and crew; quotes, jobs, documents, offers and payouts.", "bg-[#FFF7D1] border-[#FBBF24]"],
            ["Operations portal", "EasyLink Operations", "Sends job offers, approves sellers, emails STC packs, issues RCTIs and sets AI limits.", "bg-[#0B1A2E] border-[#0B1A2E] text-white"],
          ].map(([k, t, d, cls]) => (
            <div key={k} className={`rounded-2xl border p-4 ${cls}`}>
              <div className="text-[11px] font-extrabold uppercase tracking-[.12em] opacity-70">{k}</div>
              <b className="mt-1 block text-[17px]">{t}</b>
              <p className="m-0 mt-1 text-[13px] leading-relaxed opacity-85">{d}</p>
            </div>
          ))}
        </div>
        <section className="overflow-x-auto rounded-2xl border border-[#DCE2EE] bg-white">
          <table className="w-full min-w-[980px] border-collapse text-[12.5px]">
            <thead>
              <tr className="bg-[#F8FAFD] text-left text-[10.5px] uppercase tracking-[.08em] text-[#5A6478]">
                {["What", "Customer portal", "Installer portal", "EasyLink Operations", "EasyLink AI", "Stays with a person"].map((h) => (
                  <th key={h} scope="col" className="px-3 py-2.5 font-bold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r.entity} className="border-t border-[#EEF1F7] align-top">
                  <th scope="row" className="px-3 py-2.5 text-left">
                    {r.entity}
                    {r.ref && <div className="font-normal text-[#5A6478]">{r.ref}</div>}
                  </th>
                  <td className="px-3 py-2.5">{r.customer}</td>
                  <td className="px-3 py-2.5">{r.installer[1] ? <Link href={r.installer[1]}>{r.installer[0]}</Link> : r.installer[0]}</td>
                  <td className="px-3 py-2.5">{r.ops}</td>
                  <td className="px-3 py-2.5">{r.ai}</td>
                  <td className="px-3 py-2.5">{r.human}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <p className="m-0 text-[12.5px] text-[#5A6478]">
          Every AI action records which agent did it, what it used, the rule that applied and why. You can see them in the <Link href="/installers/dashboard/activity">Activity log</Link>.
        </p>
      </div>
    </div>
  );
}
