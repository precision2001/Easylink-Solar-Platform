"use client";

import { useCallback, useEffect, useState } from "react";
import { Pill } from "@/components/jobs/ui";
import { Dialog, Text, danger, day, input, para, secondary, send } from "./shared";

type Plan = { level: string; name: string; options: { designs: number; priceMonthly: number }[] };
type Data = {
  plans: Plan[];
  membership: { level: string; designs: number; priceMonthly: number; status: string; billingPaused: boolean; cancelAtPeriodEnd: boolean; currentPeriodEnd: string | null; trialEndsAt: string | null; promoCode: string | null; billed: boolean } | null;
};
type Action = "change" | "pause" | "resume" | "cancel" | "keep";
const ASK: Record<Exclude<Action, "change">, { title: string; button: string; text: (end: string) => string; done: string; red?: boolean }> = {
  pause: { title: "Pause billing?", button: "Pause billing", text: () => "They keep their plan and aren't charged until you start billing again. Bills due while it's paused are cancelled, not saved up.", done: "Billing is paused." },
  resume: { title: "Start billing again?", button: "Start billing", text: () => "They're charged on their next billing date.", done: "Billing has started again." },
  cancel: { title: "End this plan?", button: "End plan", text: (end) => `They can use it until ${end} and aren't charged again. You can undo this until then.`, done: "The plan is set to end.", red: true },
  keep: { title: "Keep this plan?", button: "Keep plan", text: () => "It carries on and they're charged as normal.", done: "The plan carries on." },
};
const price = (n: number) => (n * 1.1).toLocaleString("en-AU", { style: "currency", currency: "AUD" });

/** An installer's plan: change it, pause billing or end it. The installer is emailed every time. */
export function InstallerPlan({ installerId, onDone }: { installerId: string; onDone: (m: string) => void }) {
  const url = `/api/admin/memberships/installer/${installerId}`;
  const [d, setD] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Action | null>(null);
  const load = useCallback(() => send<Data>(url).then(setD, (e: Error) => setError(e.message)), [url]);
  useEffect(() => void load(), [load]);
  if (error) return <p role="alert" className="m-0 text-[14px] text-[#B42318]">{error}</p>;
  if (!d) return <p className="m-0 text-[14px] text-[#5B6B80]">Loading…</p>;
  const m = d.membership;
  if (!m) return <p className="m-0 text-[14px] text-[#5B6B80]">No plan. They choose and pay for one in Plan in their portal.</p>;
  const end = m.currentPeriodEnd ? day(m.currentPeriodEnd) : "the end of the billing period";
  const name = d.plans.find((p) => p.level === m.level)?.name ?? m.level;
  async function save(action: Action, body: Record<string, unknown>, done: string) {
    const r = await send<{ emailed: boolean }>(url, "POST", { action, ...body });
    setOpen(null);
    await load();
    onDone(`${done}${r.emailed ? " They've been emailed." : " The email to them didn't send, so tell them yourself."}`);
  }
  const reason = <Text label="Reason (staff only)" name="reason" required minLength={3} maxLength={300} />;
  const ask = open && open !== "change" ? ASK[open] : null;
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-[14px]">
        <b className="text-[15px]">{name}, {m.designs.toLocaleString("en-AU")} designs a month</b>
        {m.status === "PAST_DUE" ? <Pill tone="bad">Payment failed</Pill> : null}
        {m.status === "TRIALING" ? <Pill tone="info">Free until {m.trialEndsAt ? day(m.trialEndsAt) : end}</Pill> : null}
        {m.billingPaused ? <Pill tone="warn">Billing paused</Pill> : null}
        {m.cancelAtPeriodEnd ? <Pill tone="warn">Ends {end}</Pill> : null}
      </div>
      <p className="m-0 text-[14px] text-[#475569]">{price(m.priceMonthly)} a month including GST{m.promoCode ? `, before promotion ${m.promoCode}` : ""}.{!m.cancelAtPeriodEnd && !m.billingPaused && m.currentPeriodEnd ? ` Next bill ${end}.` : ""}</p>
      {!m.billed ? <p className="m-0 text-[13px] text-[#5B6B80]">This plan isn&apos;t billed through Stripe, so it can&apos;t be changed here.</p> : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={secondary} onClick={() => setOpen("change")}>Change plan</button>
          <button type="button" className={secondary} onClick={() => setOpen(m.billingPaused ? "resume" : "pause")}>{m.billingPaused ? "Start billing" : "Pause billing"}</button>
          <button type="button" className={m.cancelAtPeriodEnd ? secondary : danger} onClick={() => setOpen(m.cancelAtPeriodEnd ? "keep" : "cancel")}>{m.cancelAtPeriodEnd ? "Keep plan" : "End plan"}</button>
        </div>
      )}
      {open === "change" ? (
        <Dialog title="Change plan" submit="Change plan" onClose={() => setOpen(null)} onSubmit={(f) => { const [level, designs] = String(f.get("plan")).split(":"); return save("change", { level, designs: Number(designs), reason: String(f.get("reason")).trim() }, "Plan changed."); }}>
          <p className={para}>Get their OK first. The new plan starts now and the new price starts on their next bill.</p>
          <label className="flex flex-col gap-1 text-[14px] font-semibold text-[#334155]">New plan
            <select name="plan" required className={input} defaultValue="">
              <option value="" disabled>Choose a plan</option>
              {d.plans.flatMap((p) => p.options.filter((o) => p.level !== m.level || o.designs !== m.designs).map((o) => <option key={`${p.level}:${o.designs}`} value={`${p.level}:${o.designs}`}>{p.name}, {o.designs.toLocaleString("en-AU")} designs, {price(o.priceMonthly)} a month</option>))}
            </select>
          </label>
          {reason}
        </Dialog>
      ) : null}
      {ask && open ? <Dialog title={ask.title} submit={ask.button} red={ask.red} onClose={() => setOpen(null)} onSubmit={(f) => save(open, { reason: String(f.get("reason")).trim() }, ask.done)}><p className={para}>{ask.text(end)}</p>{reason}</Dialog> : null}
    </>
  );
}
