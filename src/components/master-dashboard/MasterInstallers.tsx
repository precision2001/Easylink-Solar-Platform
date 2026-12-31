"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AttentionBadge } from "@/components/compliance/NeedsAttention";
import { Modal, Pill } from "@/components/jobs/ui";
import { AddCrew, CrewActions, Files, InviteInstaller, ManageButtons, Notes } from "@/components/master-dashboard/installers/InstallerManage";
import { TransferOwner } from "@/components/master-dashboard/installers/TransferOwner";
import { InstallerPlan } from "@/components/master-dashboard/installers/InstallerPlan";
import { btn, call, danger, day, primary, secondary, time } from "@/components/master-dashboard/installers/shared";
import {
  ACTIONS, docsSummary, filterInstallers, needsAttention, STATUS_LABEL, trainingText,
  type AccountAction, type AccountStatus, type DocCheck, type Filter, type HistoryRow, type InstallerAccount, type InstallerDetail,
} from "@/lib/admin/installer-accounts";

const card = "flex min-w-0 flex-col gap-3 rounded-[14px] border border-[#E3E8EF] bg-white p-[18px]";

const STATUS_TONE: Record<AccountStatus, "good" | "warn" | "bad" | "neutral"> = { ACTIVE: "good", WAITING: "warn", SUSPENDED: "bad", CLOSED: "neutral" };
const DOC: Record<DocCheck["status"], ["good" | "warn" | "bad", string]> = { valid: ["good", "Current"], expiring: ["warn", "Expiring soon"], expired: ["bad", "Expired"], missing: ["bad", "Missing"] };
const LICENCE: Record<string, string> = { electrical_licence: "Electrical licence", saa_accreditation: "SAA accreditation", battery_endorsement: "Battery endorsement", white_card: "White card", working_at_heights: "Working at heights", other: "Other licence" };
const PLAN: Record<string, string> = { standard: "Standard", pro: "Pro", elite: "Elite" };
const FILTERS: [Filter, string][] = [["all", "All"], ["attention", "Needs attention"], ["WAITING", "Waiting for approval"], ["ACTIVE", "Active"], ["SUSPENDED", "Suspended"], ["CLOSED", "Closed"]];

const ASK: Record<AccountAction, { button: string; title: (n: string) => string; text: string; reason: "no" | "optional" | "required"; danger?: boolean; done: string }> = {
  approve: { button: "Approve", title: (n) => `Approve ${n}?`, text: "They get an email saying their account is approved. Job offers still stop while a required document is missing or expired.", reason: "no", done: "approved" },
  decline: { button: "Decline", title: (n) => `Decline ${n}?`, text: "Their account is closed and they are emailed your reason.", reason: "required", danger: true, done: "declined" },
  suspend: { button: "Suspend", title: (n) => `Suspend ${n}?`, text: "They and their team can't sign in, and open job offers are withdrawn. Pages already open stop working within 15 minutes. Jobs in progress stay with them, so check if someone needs to take over. They aren't emailed.", reason: "required", danger: true, done: "suspended" },
  reactivate: { button: "Reactivate", title: (n) => `Reactivate ${n}?`, text: "They can sign in and get work again. They aren't emailed.", reason: "optional", done: "reactivated" },
  close: { button: "Close account", title: (n) => `Close ${n}'s account?`, text: "They and their team can't sign in, and open job offers are withdrawn. Jobs, documents and payment records are kept. They aren't emailed.", reason: "required", danger: true, done: "closed" },
};

const shown = (i: InstallerAccount) => i.businessName || i.name;

const PARTS = [["account", "Account"], ["documents", "Documents"], ["crew", "Crew"], ["plan", "Plan"], ["notes", "Notes"], ["history", "History"]] as const;
type Part = (typeof PARTS)[number][0];

/** Operations > Installers: every installer account, what stops their job offers, and the changes staff can make. */
export function MasterInstallers() {
  const [list, setList] = useState<InstallerAccount[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ id: string; data: InstallerDetail | null; error: string | null } | null>(null);
  const [tab, setTab] = useState<"installers" | "history">("installers");
  const [history, setHistory] = useState<HistoryRow[] | null>(null);
  const [ask, setAsk] = useState<AccountAction | "reset" | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [part, setPart] = useState<Part>("account");
  const [askError, setAskError] = useState<string | null>(null);
  const panel = useRef<HTMLElement>(null);

  const loadList = useCallback(() => call<InstallerAccount[]>().then((l) => (setList(l), setError(null)), (e: Error) => setError(e.message)), []);
  const loadDetail = useCallback((id: string) => call<InstallerDetail>(`/${id}`).then((data) => setDetail({ id, data, error: null }), (e: Error) => setDetail({ id, data: null, error: e.message })), []);
  useEffect(() => void loadList(), [loadList]);
  useEffect(() => {
    if (tab === "history") call<HistoryRow[]>("/history").then(setHistory, (e: Error) => setError(e.message));
  }, [tab]);

  const rows = useMemo(() => filterInstallers(list ?? [], search, filter), [list, search, filter]);
  const picked = list?.find((i) => i.id === pickedId) ?? null;
  const info = detail && detail.id === pickedId ? detail : null;

  function pick(id: string) {
    setPickedId(id);
    setNotice(null);
    void loadDetail(id);
    if (window.innerWidth < 1280) setTimeout(() => panel.current?.scrollIntoView({ block: "start" }), 0);
  }
  function changed(message: string) {
    setNotice(message);
    void loadList();
    if (pickedId) void loadDetail(pickedId);
  }
  function open(a: AccountAction | "reset") {
    setReason("");
    setAskError(null);
    setAsk(a);
  }
  const close = useCallback(() => setAsk(null), []);

  async function confirm() {
    if (!picked || !ask) return;
    setBusy(true);
    setAskError(null);
    try {
      if (ask === "reset") {
        const r = await call<{ sentTo: string }>(`/${picked.id}/password-reset`, "POST", {});
        setNotice(`Password reset sent to ${r.sentTo}. The link lasts 1 hour.`);
      } else {
        const r = await call<{ offersWithdrawn: number; emailed: boolean | null }>(`/${picked.id}/status`, "POST", { action: ask, reason: reason.trim() || undefined });
        setNotice(`${shown(picked)} ${ASK[ask].done}.${r.offersWithdrawn ? ` ${r.offersWithdrawn} job offer${r.offersWithdrawn === 1 ? "" : "s"} withdrawn.` : ""}${(ask === "approve" || ask === "decline") && !r.emailed ? " The email didn't send, so contact them yourself." : ""}`);
      }
      setAsk(null);
      await Promise.all([loadList(), loadDetail(picked.id)]);
    } catch (e) {
      setAskError(e instanceof Error ? e.message : "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function setRule(on: boolean) {
    if (!picked) return;
    setBusy(true);
    setError(null);
    try {
      await call(`/${picked.id}/offer-rule`, "PUT", { blockOffers: on });
      await Promise.all([loadList(), loadDetail(picked.id)]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't save");
    } finally {
      setBusy(false);
    }
  }

  const q = ask && ask !== "reset" ? ASK[ask] : null;
  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 px-4 py-6 pb-64 sm:px-8 lg:pb-14">
      <nav aria-label="Breadcrumb" className="text-[13px] text-[#5B6B80]">Installer network <span aria-hidden="true">/</span> <span className="font-semibold text-[#0F172A]">Installers</span></nav>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 font-source-sans text-[28px] font-bold text-[#0F172A]">Installers</h1>
          <p className="m-0 mt-1 max-w-[70ch] text-[14px] text-[#475569]">Invite and approve installers, check their documents, see their portal and manage their accounts.</p>
        </div>
        <button type="button" className={primary} onClick={() => setInviting(true)}>Invite installer</button>
      </div>
      <div className="flex gap-2" role="group" aria-label="View">
        {(["installers", "history"] as const).map((t) => (
          <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)} className={tab === t ? `${btn} bg-[#0B1A2E] text-white` : secondary}>{t === "installers" ? "Accounts" : "History"}</button>
        ))}
      </div>
      {error ? <p role="alert" className="m-0 rounded-[10px] border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[14px] text-[#991B1B]">{error}</p> : null}
      {notice ? <p role="status" className={`m-0 rounded-[10px] border px-3 py-2 text-[14px] font-semibold ${/didn't|Wait|Try again/.test(notice) ? "border-[#F5C77E] bg-[#FFFBEB] text-[#78350F]" : "border-[#A7E3BD] bg-[#F0FDF4] text-[#166534]"}`}>{notice}</p> : null}

      {tab === "history" ? (
        <section className={card} aria-label="History"><History rows={history} all /></section>
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
          <section className={card} aria-label="Installer accounts">
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, email, phone or area" aria-label="Search installers" className="min-h-11 w-full rounded-[10px] border border-[#CBD5E1] px-3 text-[16px]" />
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter">
              {FILTERS.map(([key, label]) => (
                <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} className={`min-h-10 rounded-[9px] border px-3 text-[13.5px] font-semibold ${filter === key ? "border-[#0B1A2E] bg-[#0B1A2E] text-white" : "border-[#CBD5E1] bg-white text-[#0F172A]"}`}>
                  {label}{list ? ` ${key === "attention" ? list.filter(needsAttention).length : key === "all" ? list.length : list.filter((i) => i.status === key).length}` : ""}
                </button>
              ))}
            </div>
            {!list ? (error ? null : <p className="m-0 text-[14px] text-[#5B6B80]">Loading…</p>) : rows.length === 0 ? <p className="m-0 text-[14px] text-[#5B6B80]">{list.length ? "No installer matches." : "No installer accounts yet."}</p> : (
              <ul className="m-0 list-none p-0" data-clarity-mask="true">
                {rows.map((i) => {
                  const d = docsSummary(i.docs);
                  return (
                    <li key={i.id} className="border-t border-[#EEF2F6]">
                      <button type="button" onClick={() => pick(i.id)} aria-current={i.id === pickedId || undefined} className={`flex min-h-16 w-full flex-wrap items-center gap-x-3 gap-y-1.5 px-2 py-2.5 text-left ${i.id === pickedId ? "bg-[#FFF7E6]" : "hover:bg-[#F8FAFC]"}`}>
                        <span className="min-w-0 flex-[1_1_220px]">
                          <b className="block text-[15px] text-[#0B4A7A]">{i.worksFor ? i.name : shown(i)}</b>
                          <span className="block break-words text-[13px] text-[#5B6B80]">{i.worksFor ? `Works for ${i.worksFor}` : i.businessName && i.businessName !== i.name ? i.name : ""}{(i.worksFor || (i.businessName && i.businessName !== i.name)) ? ", " : ""}{i.email}</span>
                        </span>
                        {needsAttention(i) ? <AttentionBadge /> : null}
                        {i.status !== "CLOSED" && !i.worksFor ? <Pill tone={d.tone}>Documents: {d.label.toLowerCase()}</Pill> : null}
                        <Pill tone={STATUS_TONE[i.status]}>{STATUS_LABEL[i.status]}</Pill>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <aside ref={panel} className={`${card} scroll-mt-4`} aria-label="Installer details">
            {!picked ? <p className="m-0 text-[14px] text-[#5B6B80]">Choose an installer to see their account.</p> : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="m-0 flex-1 font-source-sans text-[21px] font-bold text-[#0F172A]" data-clarity-mask="true">{picked.worksFor ? picked.name : shown(picked)}</h2>
                  <Pill tone={STATUS_TONE[picked.status]}>{STATUS_LABEL[picked.status]}</Pill>
                </div>
                {picked.reason && picked.status !== "ACTIVE" ? <p className="m-0 text-[14px] text-[#475569]">Reason: {picked.reason}</p> : null}
                <p className={`m-0 rounded-[10px] px-3 py-2 text-[14px] font-semibold ${picked.stops.length ? "bg-[#FEE2E2] text-[#7F1D1D]" : "bg-[#DCFCE7] text-[#14532D]"}`}>
                  {picked.stops.length ? `Job offers stopped: ${picked.stops.join(", ")}` : "Can get job offers"}
                </p>
                <div className="flex gap-1 overflow-x-auto border-b border-[#E3E8EF]" role="group" aria-label="Section">
                  {PARTS.map(([key, label]) => {
                    const complaints = key === "notes" ? info?.data?.notes.filter((n) => n.status === "open").length : 0;
                    return <button key={key} type="button" aria-pressed={part === key} onClick={() => setPart(key)} className={`min-h-11 shrink-0 border-b-[3px] px-2.5 text-[14px] font-semibold ${part === key ? "border-[#F68A0A] text-[#0F172A]" : "border-transparent text-[#475569]"}`}>{label}{complaints ? ` (${complaints} open)` : ""}</button>;
                  })}
                </div>
                {part === "account" ? (
                  <>
                <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-[14px]" data-clarity-mask="true">
                  {([["Name", picked.name], ["Email", picked.email], ["Phone", picked.phone || "None"], ["Address", picked.address || "None"], ["Areas", picked.serviceAreas.join(", ") || "None set"], ["Plan", picked.plan ? PLAN[picked.plan] ?? picked.plan : "No membership"], ["Open leads", String(picked.openLeads)], ["Signed up", day(picked.createdAt)], ["Last active", picked.lastActiveAt ? day(picked.lastActiveAt) : "Not recorded"]] as const).map(([k, v]) => (
                    <div key={k} className="contents"><dt className="text-[#5B6B80]">{k}</dt><dd className="m-0 break-words">{v}</dd></div>
                  ))}
                </dl>
                    {info?.data ? <ManageButtons key={picked.id} i={picked} d={info.data} onDone={changed} /> : info?.error ? <p role="alert" className="m-0 text-[14px] text-[#B42318]">{info.error}</p> : <p className="m-0 text-[14px] text-[#5B6B80]">Loading…</p>}
                <div className="flex flex-wrap gap-2">
                  {(picked.worksFor && picked.status === "ACTIVE" ? (["suspend"] as const) : ACTIONS[picked.status]).map((a) => (
                    <button key={a} type="button" disabled={busy} onClick={() => open(a)} className={ASK[a].danger ? danger : primary}>{ASK[a].button}</button>
                  ))}
                  {picked.status === "ACTIVE" || picked.status === "WAITING" ? <button type="button" disabled={busy} onClick={() => open("reset")} className={secondary}>Send password reset</button> : null}
                </div>

                  </>
                ) : null}
                {part === "documents" ? (
                  <>
                <h3 className="m-0 mt-2 text-[16px] font-bold">{picked.worksFor ? `${picked.worksFor}'s documents` : "Required documents"}</h3>
                <ul className="m-0 list-none p-0">
                  {picked.docs.map((d) => (
                    <li key={d.kind} className="flex items-center gap-2 border-t border-[#EEF2F6] py-2 text-[14px]">
                      <span className="flex-1">{d.label}{d.dueAt ? <span className="block text-[13px] text-[#5B6B80]">{d.status === "expired" ? "Expired" : "Expires"} {day(d.dueAt)}</span> : null}</span>
                      <Pill tone={DOC[d.status][0]}>{DOC[d.status][1]}</Pill>
                    </li>
                  ))}
                </ul>
                {!picked.worksFor ? (
                  <label className="flex min-h-11 items-center gap-2.5 text-[14px]">
                    <input type="checkbox" className="size-5 shrink-0 accent-[#B45F00]" checked={picked.blockOffers} disabled={busy} onChange={(e) => void setRule(e.target.checked)} />
                    Stop job offers when one is missing or expired
                  </label>
                ) : null}

                    <h3 className="m-0 mt-2 text-[16px] font-bold">Files</h3>
                    {info?.data ? <Files files={info.data.files} /> : info?.error ? <p role="alert" className="m-0 text-[14px] text-[#B42318]">{info.error}</p> : <p className="m-0 text-[14px] text-[#5B6B80]">Loading…</p>}
                  </>
                ) : null}
                {part === "crew" ? (
                  <>
                {!info ? <p className="m-0 text-[14px] text-[#5B6B80]">Loading…</p> : info.error ? <p role="alert" className="m-0 text-[14px] text-[#B42318]">{info.error}</p> : !info.data!.crew.length ? <p className="m-0 text-[14px] text-[#5B6B80]">No crew yet.</p> : (
                  <ul className="m-0 list-none p-0" data-clarity-mask="true">
                    {info.data!.crew.map((m) => (
                      <li key={m.id} className="border-t border-[#EEF2F6] py-2 text-[14px]">
                        <b>{m.name}</b> <span className="text-[13px] capitalize text-[#5B6B80]">{m.role}</span><span className="text-[13px] text-[#5B6B80]">{m.status === "invited" ? ", hasn't joined yet" : ""}</span>
                        {m.training && m.status !== "invited" ? <span className="block text-[13px] text-[#475569]">{trainingText(m.training)}</span> : null}
                        <span className="mt-1 flex flex-wrap gap-1.5">{m.licences.length ? m.licences.map((l) => <Pill key={l.id} tone={l.state === "expired" ? "bad" : l.state === "expiring" ? "warn" : "good"}>{LICENCE[l.kind] ?? l.kind}{l.expiresAt ? `, ${l.state === "expired" ? "expired" : "expires"} ${day(l.expiresAt)}` : ""}</Pill>) : <span className="text-[13px] text-[#5B6B80]">No licences added</span>}</span>
                        {info.data!.ownsBusiness ? <CrewActions installerId={picked.id} m={m} onDone={changed} /> : null}
                      </li>
                    ))}
                  </ul>
                )}

                    {info?.data ? (info.data.ownsBusiness && info.data.business ? <AddCrew installerId={picked.id} onDone={changed} /> : <p className="m-0 text-[13px] text-[#5B6B80]">{info.data.ownsBusiness ? "They need to open Crew in their portal once before you can add people." : "Change the team on the business owner's account."}</p>) : null}
                    {info?.data?.ownsBusiness && info.data.business ? <TransferOwner key={`${picked.id}:${info.data.crew.length}`} installerId={picked.id} onDone={(newId, message) => void loadList().then(() => { pick(newId); setNotice(message); })} /> : null}
                  </>
                ) : null}
                {part === "plan" ? (picked.worksFor ? <p className="m-0 text-[14px] text-[#5B6B80]">The plan is on {picked.worksFor}&apos;s account.</p> : <InstallerPlan key={picked.id} installerId={picked.id} onDone={changed} />) : null}
                {part === "notes" ? (info?.data ? <Notes key={picked.id} installerId={picked.id} notes={info.data.notes} onDone={changed} /> : info?.error ? <p role="alert" className="m-0 text-[14px] text-[#B42318]">{info.error}</p> : <p className="m-0 text-[14px] text-[#5B6B80]">Loading…</p>) : null}
                {part === "history" ? <History rows={info?.data?.history ?? null} /> : null}
              </>
            )}
          </aside>
        </div>
      )}

      {inviting ? <InviteInstaller onClose={() => setInviting(false)} onDone={(newId, message) => { setInviting(false); setSearch(""); setFilter("all"); void loadList().then(() => { pick(newId); setNotice(message); }); }} /> : null}
      {ask && picked ? (
        <Modal title={q ? q.title(picked.worksFor ? picked.name : shown(picked)) : "Send a password reset?"} onClose={close}>
          <form className="flex flex-col gap-4" onSubmit={(e) => (e.preventDefault(), void confirm())}>
            <p className="m-0 text-[14.5px] leading-[1.5] text-[#334155]">{q ? q.text : `${picked.name} gets a link at ${picked.email} to choose a new password. It lasts 1 hour. You won't see the password.`}</p>
            {q && q.reason !== "no" ? (
              <label className="flex flex-col gap-1 text-[14px] font-semibold text-[#334155]">Reason{q.reason === "optional" ? " (optional)" : ""}
                <textarea className="min-h-24 rounded-[10px] border border-[#CBD5E1] p-2.5 text-[16px] font-normal" maxLength={500} required={q.reason === "required"} value={reason} onChange={(e) => setReason(e.target.value)} />
              </label>
            ) : null}
            {askError ? <p role="alert" className="m-0 text-[14px] text-[#B42318]">{askError}</p> : null}
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy || (q?.reason === "required" && !reason.trim())} className={q?.danger ? `${btn} bg-[#B42318] text-white` : primary}>{busy ? "Working…" : q ? q.button : "Send reset email"}</button>
              <button type="button" className={secondary} onClick={close}>Cancel</button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}

function History({ rows, all }: { rows: HistoryRow[] | null; all?: boolean }) {
  if (!rows) return <p className="m-0 text-[14px] text-[#5B6B80]">Loading…</p>;
  if (!rows.length) return <p className="m-0 text-[14px] text-[#5B6B80]">No staff changes recorded yet.</p>;
  return (
    <ul className="m-0 list-none p-0" data-clarity-mask="true">
      {rows.map((h) => (
        <li key={h.id} className="border-t border-[#EEF2F6] py-2.5 text-[14px]">
          <b>{all ? `${h.installer}: ` : ""}{h.what}</b>
          <span className="block text-[13px] text-[#5B6B80]">{h.who}, {time(h.at)}</span>
          {h.reason ? <span className="block text-[13.5px] text-[#334155]">Reason: {h.reason}</span> : null}
        </li>
      ))}
    </ul>
  );
}
