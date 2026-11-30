"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ai, timeAgo, type AiAgentRow, type AiDecision } from "@/lib/ai-platform/client";

/**
 * Do not call: the numbers whose owners asked EasyLink to stop calling, and
 * the EasyLink AI agent that adds them the moment someone asks on a call or in
 * a message. Staff can add a number by hand, and take one off if a request was
 * recorded by mistake.
 */
const AGENT_ID = "compliance";
const API = "/api/admin/do-not-call";

type Entry = { id: string; phone: string; source: string; reason: string | null; evidence: string | null; createdAt: string };
type Marked = { phone: string; alreadyListed: boolean; contactsFlagged: number; leadsFlagged: number; callbacksCancelled: number };
type AgentState = { kind: "loading" } | { kind: "ready"; agent: AiAgentRow | null; recent: AiDecision[] } | { kind: "unavailable" };

/** +61419682098 → 0419 682 098; +61299674855 → 02 9967 4855. */
export function localNumber(e164: string): string {
  const m = e164.match(/^\+61(\d{9})$/);
  if (!m) return e164;
  const d = m[1]!;
  return d.startsWith("4") ? `0${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : `0${d[0]} ${d.slice(1, 5)} ${d.slice(5)}`;
}

const sydney = (iso: string) =>
  new Date(iso).toLocaleString("en-AU", { timeZone: "Australia/Sydney", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, { credentials: "include", cache: "no-store", ...init });
  const json = (await res.json().catch(() => null)) as { success?: boolean; message?: string; data?: T } | null;
  if (res.status === 401) throw new Error("signedout");
  if (!res.ok || !json?.success) throw new Error(json?.message || "Something went wrong. Try again.");
  return json.data as T;
}

function Tile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <section className="flex min-w-[180px] flex-1 flex-col gap-1 rounded-[14px] border border-[#E3E8EF] bg-white p-5">
      <h2 className="m-0 text-[14px] font-semibold text-[#475569]">{label}</h2>
      <div className="font-source-sans text-[30px] font-bold leading-none tabular-nums text-[#0F172A]">{value}</div>
      <div className="text-[13px] text-[#64748B]">{sub}</div>
    </section>
  );
}

export function MasterDoNotCall() {
  const [rows, setRows] = useState<Entry[] | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "signedout" | "error">("loading");
  const [agent, setAgent] = useState<AgentState>({ kind: "loading" });
  const [busyAgent, setBusyAgent] = useState(false);
  const [phone, setPhone] = useState("");
  const [reason, setReason] = useState("");
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [search, setSearch] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);

  const loadList = useCallback(async () => {
    try {
      setRows(await call<Entry[]>(""));
      setState("ready");
    } catch (e) {
      setState((e as Error).message === "signedout" ? "signedout" : "error");
    }
  }, []);

  const loadAgent = useCallback(async () => {
    try {
      const [control, activity] = await Promise.all([ai.control(), ai.activity(200).catch(() => null)]);
      setAgent({
        kind: "ready",
        agent: control.agents.find((a) => a.id === AGENT_ID) ?? null,
        recent: (activity?.decisions ?? []).filter((d) => d.agentId === AGENT_ID).slice(0, 6),
      });
    } catch {
      setAgent({ kind: "unavailable" });
    }
  }, []);

  useEffect(() => {
    void loadList();
    void loadAgent();
  }, [loadList, loadAgent]);

  const counts = useMemo(() => {
    const all = rows ?? [];
    const weekAgo = Date.now() - 7 * 86_400_000;
    return {
      total: all.length,
      byAi: all.filter((r) => r.source === "AI").length,
      byStaff: all.filter((r) => r.source !== "AI").length,
      week: all.filter((r) => new Date(r.createdAt).getTime() >= weekAgo).length,
    };
  }, [rows]);

  const shown = useMemo(() => {
    const q = search.replace(/\s/g, "").toLowerCase();
    if (!q) return rows ?? [];
    return (rows ?? []).filter(
      (r) =>
        localNumber(r.phone).replace(/\s/g, "").includes(q) ||
        r.phone.includes(q) ||
        `${r.reason ?? ""} ${r.evidence ?? ""}`.replace(/\s/g, "").toLowerCase().includes(q),
    );
  }, [rows, search]);

  async function add() {
    if (!phone.trim()) {
      setNote({ ok: false, text: "Enter the phone number to stop calling." });
      return;
    }
    setAdding(true);
    setNote(null);
    try {
      const r = await call<Marked>("", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phone.trim(), source: "STAFF", ...(reason.trim() ? { reason: reason.trim() } : {}) }),
      });
      const did = [
        r.contactsFlagged ? `${plural(r.contactsFlagged, "contact", "contacts")} marked` : "",
        r.leadsFlagged ? `${plural(r.leadsFlagged, "lead", "leads")} marked` : "",
        r.callbacksCancelled ? `${plural(r.callbacksCancelled, "call-back", "call-backs")} cancelled` : "",
      ].filter(Boolean);
      setNote({
        ok: true,
        text: `${localNumber(r.phone)} ${r.alreadyListed ? "was already on the list" : "will not be called"}.${did.length ? ` ${did.join(", ")}.` : ""}`,
      });
      setPhone("");
      setReason("");
      await loadList();
    } catch (e) {
      setNote({ ok: false, text: (e as Error).message === "signedout" ? "Your sign-in has expired. Sign in again." : (e as Error).message });
    } finally {
      setAdding(false);
    }
  }

  async function remove(id: string) {
    setRemoving(true);
    try {
      const r = await call<{ phone: string }>(`/${encodeURIComponent(id)}`, { method: "DELETE" });
      setNote({ ok: true, text: `${localNumber(r.phone)} was taken off the list and can be called again.` });
      setConfirmId(null);
      await loadList();
    } catch (e) {
      setNote({ ok: false, text: (e as Error).message });
    } finally {
      setRemoving(false);
    }
  }

  async function togglePause(row: AiAgentRow) {
    setBusyAgent(true);
    try {
      await ai.pauseAgent(row.id, !row.paused);
      await loadAgent();
    } catch {
      setNote({ ok: false, text: "Couldn't change the agent. Try again." });
    } finally {
      setBusyAgent(false);
    }
  }

  const a = agent.kind === "ready" ? agent.agent : null;

  return (
    <div className="flex min-h-full flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-[#E3E8EF] bg-white px-8 py-3.5">
        <nav aria-label="Breadcrumb" className="flex-grow text-[13px] text-[#5B6B80]">
          Communications <span aria-hidden="true">/</span> <span className="font-semibold text-[#0F172A]">Do not call</span>
        </nav>
        <Link href="/master/contact-lists" className="text-[13px] font-semibold text-[#0B4A7A] hover:underline">
          Contact lists
        </Link>
        <Link href="/master/ai-decisions" className="text-[13px] font-semibold text-[#0B4A7A] hover:underline">
          Decision records
        </Link>
      </header>

      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 px-8 py-6 pb-14">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-grow flex-col gap-1">
            <h1 className="m-0 font-source-sans text-[28px] font-bold text-[#0F172A]">Do not call</h1>
            <span className="max-w-[80ch] text-[14px] text-[#475569]">People who asked EasyLink to stop calling them. A number on this list is never offered to the dialler or to EasyLink AI.</span>
          </div>
          <button
            type="button"
            onClick={() => {
              void loadList();
              void loadAgent();
            }}
            className="h-9 rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-[13px] font-semibold text-[#0F172A] hover:border-[#94A3B8]"
          >
            Refresh
          </button>
        </div>

        {/* The agent */}
        <section className="rounded-[14px] border border-[#E3E8EF] bg-white p-5" aria-labelledby="dnc-agent">
          <div className="flex flex-wrap items-start gap-3">
            <div className="flex min-w-[260px] flex-1 flex-col gap-1">
              <h2 id="dnc-agent" className="m-0 font-source-sans text-[18px] font-bold text-[#0F172A]">
                Do not call agent <span className="ml-1 text-[13px] font-semibold text-[#64748B]">EasyLink AI</span>
              </h2>
              {agent.kind === "loading" && <p className="m-0 text-[14px] text-[#475569]">Checking the agent…</p>}
              {agent.kind === "unavailable" && <p className="m-0 text-[14px] text-[#475569]">The agent&apos;s status can&apos;t be read right now. The list below still works.</p>}
              {agent.kind === "ready" && !a && (
                <p className="m-0 text-[14px] text-[#92400E]">▲ Not switched on yet. It starts once the latest AI platform release is approved. Until then, add numbers by hand below.</p>
              )}
              {a && (
                <>
                  <p className="m-0 text-[14px] text-[#0F172A]">
                    <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ background: a.paused ? "#B45309" : "#16A34A" }} aria-hidden="true" />
                    <strong>{a.paused ? "Paused" : "On"}</strong>
                    {a.paused ? " · requests on calls are not being recorded automatically" : " · acts on its own, without waiting for approval"}
                  </p>
                  <p className="m-0 text-[13px] text-[#475569]">
                    Last 24 hours: looked at {plural(a.decisions24h, "call or message", "calls or messages")} that may have asked us to stop, and blocked {plural(a.executed24h, "number", "numbers")}.
                  </p>
                </>
              )}
            </div>
            {a && (
              <button
                type="button"
                disabled={busyAgent}
                onClick={() => void togglePause(a)}
                className="h-9 rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-[13px] font-semibold text-[#0F172A] hover:border-[#94A3B8] disabled:opacity-50"
              >
                {busyAgent ? "Saving…" : a.paused ? "Turn agent on" : "Pause agent"}
              </button>
            )}
          </div>
          <ol className="mb-0 mt-4 flex list-none flex-wrap gap-3 p-0 text-[13px] text-[#334155]">
            {[
              ["1", "Listens", "Wakes only when a call, voicemail, text or email has wording like “stop calling me”."],
              ["2", "Checks", "Reads that part. “Call me later” or “not interested” is not a request to stop."],
              ["3", "Blocks", "Adds the number here, marks matching contacts and leads, and cancels open call-backs."],
            ].map(([n, t, d]) => (
              <li key={n} className="flex min-w-[220px] flex-1 gap-2.5 rounded-[10px] bg-[#F8FAFC] p-3">
                <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[#0B2545] text-[12px] font-bold text-white" aria-hidden="true">
                  {n}
                </span>
                <span>
                  <strong className="text-[#0F172A]">{t}.</strong> {d}
                </span>
              </li>
            ))}
          </ol>
          {agent.kind === "ready" && agent.recent.length > 0 && (
            <details className="mt-3 text-[13px] text-[#334155]">
              <summary className="cursor-pointer font-semibold text-[#0B4A7A]">What the agent did recently</summary>
              <ul className="mb-0 mt-2 flex list-none flex-col gap-1.5 p-0">
                {agent.recent.map((d) => (
                  <li key={d.id} className="flex flex-wrap gap-x-2">
                    <span className="w-[72px] flex-none text-[#64748B]">{timeAgo(d.createdAt)}</span>
                    <strong className="text-[#0F172A]">{d.outcome === "executed" ? "Blocked a number" : d.outcome === "error" ? "Could not finish" : "No action"}</strong>
                    <span className="min-w-0 flex-1 text-[#475569]">{d.reasoningSummary}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>

        {state === "loading" && <p className="text-[14px] text-[#475569]">Loading the list…</p>}
        {state === "signedout" && <p className="rounded-[12px] border border-[#E3E8EF] bg-white p-5 text-[14px] text-[#334155]">Your sign-in has expired. Sign in again to see the list.</p>}
        {state === "error" && (
          <p className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] p-5 text-[14px] text-[#991B1B]">
            Couldn&apos;t load the list.{" "}
            <button type="button" onClick={() => void loadList()} className="font-semibold underline">
              Try again
            </button>
          </p>
        )}

        {state === "ready" && rows && (
          <>
            <div className="flex flex-wrap gap-4">
              <Tile label="On the list" value={counts.total.toLocaleString("en-AU")} sub="Never called" />
              <Tile label="Added by EasyLink AI" value={counts.byAi.toLocaleString("en-AU")} sub="From calls and messages" />
              <Tile label="Added by staff" value={counts.byStaff.toLocaleString("en-AU")} sub="Entered on this page" />
              <Tile label="Last 7 days" value={counts.week.toLocaleString("en-AU")} sub="New requests" />
            </div>

            <section className="rounded-[14px] border border-[#E3E8EF] bg-white p-5" aria-labelledby="dnc-add">
              <h2 id="dnc-add" className="m-0 font-source-sans text-[18px] font-bold text-[#0F172A]">
                Add a number
              </h2>
              <p className="mb-3 mt-1 max-w-[80ch] text-[13px] text-[#475569]">For a request made in person, by letter or on a call the agent did not hear.</p>
              <form
                className="flex flex-wrap items-start gap-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void add();
                }}
              >
                <label htmlFor="dnc-phone" className="flex min-w-[200px] flex-1 flex-col gap-1 text-[13px] font-semibold text-[#0F172A]">
                  Phone number
                  <input
                    id="dnc-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="off"
                    placeholder="0400 000 000"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="h-10 w-full rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-[14px] font-normal tabular-nums text-[#0F172A]"
                  />
                </label>
                <label htmlFor="dnc-reason" className="flex min-w-[260px] flex-[2] flex-col gap-1 text-[13px] font-semibold text-[#0F172A]">
                  <span>
                    Note <span className="font-normal text-[#64748B]">(optional)</span>
                  </span>
                  <input
                    id="dnc-reason"
                    type="text"
                    maxLength={300}
                    placeholder="How and when they asked"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="h-10 w-full rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-[14px] font-normal text-[#0F172A]"
                  />
                </label>
                <div className="pt-[21px]">
                  <button type="submit" disabled={adding} className="h-10 rounded-[10px] bg-[#0B2545] px-5 text-[14px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
                    {adding ? "Adding…" : "Stop calling this number"}
                  </button>
                </div>
              </form>
              <p className="mb-0 mt-3 min-h-[18px] text-[13px]" role="status" aria-live="polite" style={{ color: note ? (note.ok ? "#166534" : "#B91C1C") : "#64748B" }}>
                {note?.text ?? ""}
              </p>
            </section>

            <section className="rounded-[14px] border border-[#E3E8EF] bg-white p-5" aria-labelledby="dnc-list">
              <div className="flex flex-wrap items-center gap-3">
                <h2 id="dnc-list" className="m-0 flex-grow font-source-sans text-[18px] font-bold text-[#0F172A]">
                  Numbers on the list
                </h2>
                <label htmlFor="dnc-search" className="sr-only">
                  Search the list
                </label>
                <input
                  id="dnc-search"
                  type="search"
                  placeholder="Search number or note"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-9 w-full max-w-[280px] rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-[13px] text-[#0F172A]"
                />
              </div>
              {rows.length === 0 ? (
                <p className="mb-0 mt-3 text-[14px] text-[#475569]">Nobody has asked to stop being called yet.</p>
              ) : shown.length === 0 ? (
                <p className="mb-0 mt-3 text-[14px] text-[#475569]">No number or note matches that search.</p>
              ) : (
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
                    <thead>
                      <tr className="text-[#475569]">
                        <th scope="col" className="border-b border-[#E3E8EF] p-2 font-semibold">Number</th>
                        <th scope="col" className="border-b border-[#E3E8EF] p-2 font-semibold">Added (Sydney time)</th>
                        <th scope="col" className="border-b border-[#E3E8EF] p-2 font-semibold">Added by</th>
                        <th scope="col" className="border-b border-[#E3E8EF] p-2 font-semibold">What they said or why</th>
                        <th scope="col" className="border-b border-[#E3E8EF] p-2 text-right font-semibold">
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((r) => (
                        <tr key={r.id} className="align-top">
                          <td className="whitespace-nowrap border-b border-[#EEF2F6] px-2 py-2.5 font-semibold tabular-nums text-[#0F172A]">{localNumber(r.phone)}</td>
                          <td className="whitespace-nowrap border-b border-[#EEF2F6] px-2 py-2.5 text-[#475569]">{sydney(r.createdAt)}</td>
                          <td className="whitespace-nowrap border-b border-[#EEF2F6] px-2 py-2.5">
                            <span className="rounded-full px-2 py-0.5 text-[12px] font-semibold" style={r.source === "AI" ? { color: "#1E40AF", background: "#DBEAFE" } : { color: "#334155", background: "#EEF2F6" }}>
                              {r.source === "AI" ? "EasyLink AI" : "Staff"}
                            </span>
                          </td>
                          <td className="border-b border-[#EEF2F6] px-2 py-2.5 text-[#334155]">
                            {r.evidence && <span className="block">&ldquo;{r.evidence}&rdquo;</span>}
                            {r.reason && <span className="block text-[#64748B]">{r.reason}</span>}
                            {!r.evidence && !r.reason && <span className="text-[#94A3B8]">No note</span>}
                          </td>
                          <td className="border-b border-[#EEF2F6] px-2 py-2.5 text-right">
                            {confirmId === r.id ? (
                              <span className="inline-flex flex-wrap items-center justify-end gap-2">
                                <span className="text-[12px] text-[#7F1D1D]">It can be called again. Sure?</span>
                                <button type="button" disabled={removing} onClick={() => void remove(r.id)} className="h-8 rounded-[8px] bg-[#B91C1C] px-3 text-[12px] font-semibold text-white disabled:opacity-50">
                                  {removing ? "Removing…" : "Take off list"}
                                </button>
                                <button type="button" onClick={() => setConfirmId(null)} className="h-8 rounded-[8px] border border-[#CBD5E1] bg-white px-3 text-[12px] font-semibold text-[#0F172A]">
                                  Keep
                                </button>
                              </span>
                            ) : (
                              <button type="button" onClick={() => setConfirmId(r.id)} aria-label={`Take ${localNumber(r.phone)} off the list`} className="h-8 rounded-[8px] border border-[#CBD5E1] bg-white px-3 text-[12px] font-semibold text-[#0F172A] hover:border-[#94A3B8]">
                                Take off list
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <p className="m-0 max-w-[95ch] text-[13px] text-[#64748B]">
              <strong className="text-[#475569]">What this list covers:</strong> outbound calls from the Agent Dialer and from EasyLink AI. Adding a number also marks matching contacts &ldquo;Asked not to be called&rdquo;, withdraws call consent on matching leads and cancels
              their open call-backs. Taking a number off lifts the block on the number only; those marks stay until someone changes them. This is separate from the national Do Not Call Register, which is checked on the Contact lists page.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
