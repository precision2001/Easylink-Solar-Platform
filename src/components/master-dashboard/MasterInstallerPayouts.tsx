"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pill } from "@/components/jobs/ui";
import { Dialog, Text, danger, day, para, primary, secondary, send, time } from "@/components/master-dashboard/installers/shared";
import { maySendMoney, mayStartRun, type StaffLevel } from "@/lib/admin/staff-levels";

const API = "/api/admin/payout-runs";
type Ready = { paymentId: string; installerId: string; installer: string; customer: string; description: string; amountMinor: number; receivedAt: string; jobDone: boolean | null; stop: string | null };
type RunRow = { id: string; number: number; status: Status; createdAt: string; releasedAt: string | null; totalMinor: number; jobs: number; installers: number };
type Status = "draft" | "approved" | "released" | "cancelled";
type Item = { id: string; paymentId: string; installerId: string; installer: string; customer: string; description: string; amountMinor: number; status: "waiting" | "paid" | "dropped"; problem: string | null; jobDone: boolean | null; rcti: string | null };
type Run = { id: string; number: number; status: Status; note: string | null; steps: { what: string; by: string | null; at: string }[]; items: Item[] };
type Overview = { ready: Ready[]; runs: RunRow[]; paidThisFyMinor: number };

const money = (minor: number) => (minor / 100).toLocaleString("en-AU", { style: "currency", currency: "AUD" });
const sum = (xs: { amountMinor: number }[]) => xs.reduce((s, x) => s + x.amountMinor, 0);
const STATUS: Record<Status, ["neutral" | "good" | "warn" | "info", string]> = { draft: ["warn", "Needs approval"], approved: ["info", "Approved, pay now"], released: ["good", "Paid"], cancelled: ["neutral", "Cancelled"] };
const card = "flex min-w-0 flex-col gap-3 rounded-[14px] border border-[#E3E8EF] bg-white p-[18px]";
const byInstaller = <T extends { installerId: string; installer: string }>(rows: T[]) => {
  const m = new Map<string, T[]>();
  for (const r of rows) m.set(r.installerId, [...(m.get(r.installerId) ?? []), r]);
  return [...m.values()];
};
const Job = ({ done }: { done: boolean | null }) => (done === null ? <Pill>No job linked</Pill> : done ? <Pill tone="good">Install finished</Pill> : <Pill tone="warn">Install not finished</Pill>);

/** One line per installer, for making the bank transfers. */
function downloadCsv(run: Run) {
  const cell = (v: string) => `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
  const rows = byInstaller(run.items.filter((i) => i.status !== "dropped")).map((g) => [g[0]!.installer, (sum(g) / 100).toFixed(2), `EasyLink run ${run.number}`, g.map((i) => i.customer).join("; ")].map(cell).join(","));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([["Installer,Amount,Reference,Customers", ...rows].join("\r\n")], { type: "text/csv" }));
  a.download = `payout-run-${run.number}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Operations > Installer payouts: choose paid jobs, approve, pay by bank transfer, mark paid. */
export function MasterInstallerPayouts() {
  const [data, setData] = useState<Overview | null>(null);
  const [level, setLevel] = useState<StaffLevel | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [run, setRun] = useState<Run | null>(null);
  const [ask, setAsk] = useState<"start" | "approve" | "release" | "cancel" | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => send<Overview>(API).then((d) => (setData(d), setError(null)), (e: Error) => setError(e.message)), []);
  useEffect(() => {
    void load();
    send<{ level: StaffLevel }>("/api/admin/staff-levels/me").then((r) => setLevel(r.level), () => {});
  }, [load]);

  const ready = useMemo(() => (data?.ready ?? []).filter((r) => !r.stop), [data]);
  const stopped = useMemo(() => (data?.ready ?? []).filter((r) => r.stop), [data]);
  const picked = ready.filter((r) => chosen.has(r.paymentId));
  const toggle = (ids: string[], on: boolean) => setChosen((c) => { const n = new Set(c); for (const id of ids) if (on) n.add(id); else n.delete(id); return n; });

  async function open(id: string) {
    setNotice(null);
    try {
      setRun(await send<Run>(`${API}/${id}`));
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't load");
    }
  }
  async function takeOut(itemId: string) {
    if (!run) return;
    setBusy(true);
    try {
      setRun(await send<Run>(`${API}/${run.id}/items/${itemId}`, "DELETE"));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work");
    } finally {
      setBusy(false);
    }
  }
  const after = async (r: Run, message: string) => { setAsk(null); setRun(r); setNotice(message); setChosen(new Set()); await load(); };

  const live = run?.items.filter((i) => i.status !== "dropped") ?? [];
  const problems = run ? live.filter((i) => i.status === "waiting" && i.problem) : [];
  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 px-4 py-6 pb-64 sm:px-8 lg:pb-14">
      <nav aria-label="Breadcrumb" className="text-[13px] text-[#5B6B80]">Installer network <span aria-hidden="true">/</span> <span className="font-semibold text-[#0F172A]">Installer payouts</span></nav>
      <div>
        <h1 className="m-0 font-source-sans text-[28px] font-bold text-[#0F172A]">Installer payouts</h1>
        <p className="m-0 mt-1 max-w-[75ch] text-[14px] text-[#475569]">Choose jobs customers have paid for, approve the run, pay each installer from your bank, then mark the run paid. EasyLink doesn&apos;t move the money for you.</p>
      </div>
      {error ? <p role="alert" className="m-0 rounded-[10px] border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[14px] text-[#991B1B]">{error}</p> : null}
      {notice ? <p role="status" className="m-0 rounded-[10px] border border-[#A7E3BD] bg-[#F0FDF4] px-3 py-2 text-[14px] font-semibold text-[#166534]">{notice}</p> : null}

      {run ? (
        <section className={card} aria-label={`Payout run ${run.number}`}>
          <button type="button" className="self-start py-1 text-[14px] font-bold text-[#0B4A7A] hover:underline" onClick={() => (setRun(null), setNotice(null))}>Back to all payouts</button>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="m-0 font-source-sans text-[21px] font-bold">Run {run.number}</h2>
            <Pill tone={STATUS[run.status][0]}>{STATUS[run.status][1]}</Pill>
            <b className="ml-auto text-[21px] tabular-nums">{money(sum(live))}</b>
          </div>
          <p className="m-0 text-[13px] text-[#5B6B80]" data-clarity-mask="true">{run.steps.map((s) => `${s.what} by ${s.by ?? "someone"}, ${time(s.at)}`).join(". ")}.{run.note ? ` ${run.note}` : ""}</p>
          {problems.length ? <p role="alert" className="m-0 rounded-[10px] border border-[#F5C77E] bg-[#FFFBEB] px-3 py-2 text-[14px] text-[#78350F]">{run.status === "approved" ? "Something changed since approval. Don't pay the jobs marked below; they won't be recorded." : "Take out the jobs marked below before you approve."}</p> : null}
          <div data-clarity-mask="true">
            {byInstaller(run.items).map((g) => (
              <div key={g[0]!.installerId} className="border-t border-[#E3E8EF] py-3">
                <div className="flex flex-wrap items-center gap-2 text-[15px]"><b className="flex-1">{g[0]!.installer}</b><b className="tabular-nums">{money(sum(g.filter((i) => i.status !== "dropped")))}</b></div>
                <ul className="m-0 mt-1 list-none p-0">
                  {g.map((i) => (
                    <li key={i.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-[14px]">
                      <span className="min-w-0 flex-[1_1_220px]"><span className={i.status === "dropped" ? "text-[#5B6B80] line-through" : ""}>{i.customer}</span><span className="block text-[13px] text-[#5B6B80]">{i.description}</span>{i.problem ? <span className="block text-[13px] font-semibold text-[#B42318]">{i.problem}</span> : null}</span>
                      {i.status === "waiting" ? <Job done={i.jobDone} /> : i.status === "paid" ? <Pill tone={i.rcti ? "good" : "warn"}>{i.rcti ?? "Paid, no tax invoice yet"}</Pill> : <Pill>Not paid</Pill>}
                      <span className="min-w-[96px] text-right tabular-nums">{money(i.amountMinor)}</span>
                      {run.status === "draft" && i.status === "waiting" && mayStartRun(level) ? <button type="button" disabled={busy} aria-label={`Take out ${i.customer}`} className="min-h-11 px-1 text-[13.5px] font-bold text-[#B42318] hover:underline" onClick={() => void takeOut(i.id)}>Take out</button> : null}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {run.status === "draft" && maySendMoney(level) ? <button type="button" className={primary} disabled={!live.length || !!problems.length} onClick={() => setAsk("approve")}>Approve run</button> : null}
            {run.status === "approved" && maySendMoney(level) ? <button type="button" className={primary} onClick={() => setAsk("release")}>Mark as paid</button> : null}
            {run.status === "approved" || run.status === "released" ? <button type="button" className={secondary} onClick={() => downloadCsv(run)}>Download payment list</button> : null}
            {(run.status === "draft" || run.status === "approved") && mayStartRun(level) ? <button type="button" className={danger} onClick={() => setAsk("cancel")}>Cancel run</button> : null}
          </div>
          {(run.status === "draft" || run.status === "approved") && level && !maySendMoney(level) ? <p className="m-0 text-[13px] text-[#5B6B80]">Only an owner or finance can approve a run or mark it paid.</p> : null}
        </section>
      ) : !data ? (error ? null : <p className="m-0 text-[14px] text-[#5B6B80]">Loading…</p>) : (
        <>
          <dl className="m-0 grid gap-3 sm:grid-cols-3">
            {([["Ready to pay", money(sum(ready)), `${ready.length} job${ready.length === 1 ? "" : "s"}`], ["Can't be paid yet", money(sum(stopped)), `${stopped.length} job${stopped.length === 1 ? "" : "s"}`], ["Paid this financial year", money(data.paidThisFyMinor), "Since 1 July"]] as const).map(([k, v, s]) => (
              <div key={k} className={`${card} !gap-0.5`}><dt className="text-[13px] font-semibold text-[#5B6B80]">{k}</dt><dd className="m-0 font-source-sans text-[26px] font-bold tabular-nums">{v}</dd><dd className="m-0 text-[13px] text-[#5B6B80]">{s}</dd></div>
            ))}
          </dl>
          <section className={card} aria-label="Ready to pay">
            <h2 className="m-0 text-[18px] font-bold">Ready to pay</h2>
            <p className="m-0 text-[13px] text-[#5B6B80]">Each amount is all the customer paid. No EasyLink fee is taken off.</p>
            {!ready.length ? <p className="m-0 text-[14px] text-[#5B6B80]">Nothing to pay. Jobs appear here once a customer&apos;s payment to an installer comes in.</p> : (
              <div data-clarity-mask="true">
                {byInstaller(ready).map((g) => {
                  const ids = g.map((r) => r.paymentId);
                  return (
                    <fieldset key={g[0]!.installerId} className="m-0 min-w-0 border-0 border-t border-solid border-[#E3E8EF] p-0 py-2">
                      <legend className="sr-only">{g[0]!.installer}</legend>
                      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-bold"><input type="checkbox" className="size-5 shrink-0 accent-[#B45F00]" checked={ids.every((x) => chosen.has(x))} onChange={(e) => toggle(ids, e.target.checked)} /><span className="flex-1">{g[0]!.installer}</span><span className="tabular-nums">{money(sum(g))}</span></label>
                      {g.map((r) => (
                        <label key={r.paymentId} className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 py-1 pl-8 text-[14px]">
                          <input type="checkbox" className="size-5 shrink-0 accent-[#B45F00]" checked={chosen.has(r.paymentId)} onChange={(e) => toggle([r.paymentId], e.target.checked)} />
                          <span className="min-w-0 flex-[1_1_200px]">{r.customer}<span className="block text-[13px] text-[#5B6B80]">{r.description}, received {day(r.receivedAt)}</span></span>
                          <Job done={r.jobDone} /><span className="min-w-[96px] text-right tabular-nums">{money(r.amountMinor)}</span>
                        </label>
                      ))}
                    </fieldset>
                  );
                })}
              </div>
            )}
            {picked.length && mayStartRun(level) ? <button type="button" className={`${primary} self-start`} onClick={() => setAsk("start")}>Start a run, {money(sum(picked))}</button> : null}
          </section>
          {stopped.length ? (
            <section className={card} aria-label="Can't be paid yet">
              <h2 className="m-0 text-[18px] font-bold">Can&apos;t be paid yet</h2>
              <ul className="m-0 list-none p-0" data-clarity-mask="true">{stopped.map((r) => <li key={r.paymentId} className="flex flex-wrap gap-x-3 border-t border-[#EEF2F6] py-2 text-[14px]"><span className="min-w-0 flex-[1_1_240px]"><b>{r.customer}</b>, {r.installer}<span className="block text-[13px] text-[#B42318]">{r.stop}</span></span><span className="tabular-nums">{money(r.amountMinor)}</span></li>)}</ul>
            </section>
          ) : null}
          <section className={card} aria-label="Runs">
            <h2 className="m-0 text-[18px] font-bold">Runs</h2>
            {!data.runs.length ? <p className="m-0 text-[14px] text-[#5B6B80]">No runs yet.</p> : (
              <ul className="m-0 list-none p-0">{data.runs.map((r) => (
                <li key={r.id} className="border-t border-[#EEF2F6]"><button type="button" onClick={() => void open(r.id)} className="flex min-h-14 w-full flex-wrap items-center gap-x-3 gap-y-1 px-1 py-2 text-left text-[14px] hover:bg-[#F8FAFC]"><span className="flex-[1_1_200px]"><b className="text-[15px] text-[#0B4A7A]">Run {r.number}</b><span className="block text-[13px] text-[#5B6B80]">{day(r.releasedAt ?? r.createdAt)}, {r.jobs} job{r.jobs === 1 ? "" : "s"}</span></span><Pill tone={STATUS[r.status][0]}>{STATUS[r.status][1]}</Pill><b className="min-w-[96px] text-right tabular-nums">{money(r.totalMinor)}</b></button></li>
              ))}</ul>
            )}
          </section>
        </>
      )}

      {ask === "start" ? (
        <Dialog title="Start a payout run?" submit="Start run" onClose={() => setAsk(null)} onSubmit={async (f) => after(await send<Run>(API, "POST", { paymentIds: picked.map((p) => p.paymentId), note: String(f.get("note")).trim() || null }), "Run started. An owner or finance approves it next.")}>
          <p className={para}>{picked.length} job{picked.length === 1 ? "" : "s"} for {byInstaller(picked).length} installer{byInstaller(picked).length === 1 ? "" : "s"}, {money(sum(picked))}. Nothing is paid yet.{picked.some((p) => p.jobDone === false) ? " Some of these installs aren't finished." : ""}</p>
          <Text label="Note (optional)" name="note" maxLength={200} />
        </Dialog>
      ) : null}
      {run && ask === "approve" ? (
        <Dialog title={`Approve ${money(sum(live))}?`} submit="Approve run" onClose={() => setAsk(null)} onSubmit={async () => after(await send<Run>(`${API}/${run.id}/approve`, "POST", {}), "Approved. Download the payment list, pay from your bank, then mark it paid.")}>
          <p className={para}>Your name is recorded. No money moves until you pay each installer from your bank.{live.some((i) => i.jobDone === false) ? " Some of these installs aren't finished." : ""}</p>
        </Dialog>
      ) : null}
      {run && ask === "release" ? (
        <Dialog title="Mark this run as paid?" submit="Mark as paid" onClose={() => setAsk(null)} onSubmit={async (f) => {
          const r = await send<Run>(`${API}/${run.id}/release`, "POST", { reference: String(f.get("reference")).trim() || null });
          const before = new Set(live.map((i) => i.id));
          const not = r.items.filter((i) => i.status === "dropped" && before.has(i.id)).length;
          await after(r, `Run ${r.number} is marked paid.${not ? ` ${not} job${not === 1 ? " was" : "s were"} not recorded. Check the reasons below.` : ""}`);
        }}>
          <p className={para}>Only do this once you have made the bank transfers. Installers see these jobs as paid and their tax invoices are issued. This can&apos;t be undone.</p>
          <Text label="Bank reference (optional)" name="reference" maxLength={200} />
        </Dialog>
      ) : null}
      {run && ask === "cancel" ? (
        <Dialog red title={`Cancel run ${run.number}?`} submit="Cancel run" onClose={() => setAsk(null)} onSubmit={async () => after(await send<Run>(`${API}/${run.id}/cancel`, "POST", {}), "Run cancelled. Its jobs are ready to pay again.")}>
          <p className={para}>Its jobs go back to Ready to pay. Don&apos;t cancel if you have already paid any of them from your bank.</p>
        </Dialog>
      ) : null}
    </div>
  );
}
