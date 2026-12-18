"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getControlPanels } from "@/components/master-dashboard/controlPanelsApi";
import { useHint } from "@/components/shared/Hint";
import { ai } from "@/lib/ai-platform/client";
import { CONTROL_HINTS } from "@/lib/menu-hints/controls";
import { actionsOff, GROUPS, kindLabel, SOURCE_LABEL, withAi, type AiState, type PanelDetail } from "@/lib/admin/control-panels";

/** Colour follows the meaning; the word is always shown too. */
const TONE: Record<string, string> = {
  On: "border-[#86D9A4] bg-[#DCFCE7] text-[#14532D]",
  Off: "border-[#334155] bg-[#334155] text-white",
  Locked: "border-[#FCD34D] bg-[#FEF3C7] text-[#713F12]",
  Shadow: "border-[#94A3B8] bg-[#E2E8F0] text-[#1E293B]",
  Recommends: "border-[#5BAEE3] bg-[#D6ECFC] text-[#0B2540]",
  Decides: "border-[#0B4A7A] bg-[#0B4A7A] text-white",
};
const PLAIN = "border-[#CBD5E1] bg-white text-[#334155]";
const when = (iso: string) => new Date(iso).toLocaleString("en-AU", { timeZone: "Australia/Sydney", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const PLAN: Record<string, string> = { standard: "Standard plan", pro: "Pro plan", elite: "Elite plan" };

/** Ops: one account's panel. What is in force, what decided it and why. Read only (stage 1). */
export function MasterControlPanel({ id }: { id: string }) {
  const [panel, setPanel] = useState<PanelDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aiState, setAiState] = useState<AiState>("loading");
  const [tries, setTries] = useState(0);

  useEffect(() => {
    const stop = new AbortController();
    getControlPanels<PanelDetail>(`/${encodeURIComponent(id)}`, stop.signal)
      .then((r) => { setPanel(r.data); setError(null); })
      .catch((e: unknown) => { if (!stop.signal.aborted) setError(e instanceof Error ? e.message : "Couldn't load this panel. Try again."); });
    ai.control().then((c) => { if (!stop.signal.aborted) setAiState(c); }).catch(() => { if (!stop.signal.aborted) setAiState("offline"); });
    return () => stop.abort();
  }, [id, tries]);

  const off = actionsOff(aiState);
  const { bind, bubble } = useHint();

  return (
    <div className="flex min-h-full flex-col text-[#0F172A]">
      <header className="border-b border-[#E3E8EF] bg-white px-4 py-3.5 md:px-8">
        <nav aria-label="Breadcrumb" className="text-[13px] text-[#5B6B80]">
          AI operations <span aria-hidden="true">/</span> <Link href="/master/control-panels" className="text-[#0B4A7A] underline">Control panels</Link> <span aria-hidden="true">/</span>{" "}
          <span className="font-semibold text-[#0F172A]">{panel?.name ?? "Account"}</span>
        </nav>
      </header>
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 px-4 py-6 pb-14 md:px-8">
        {error ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-[12px] bg-[#FEF2F2] px-4 py-3 text-[14px] text-[#7F1D1D]">
            <span className="grow">{error}</span>
            <button type="button" onClick={() => { setAiState("loading"); setTries((t) => t + 1); }} className="min-h-[44px] rounded-[10px] border border-[#FCA5A5] bg-white px-4 font-semibold">Try again</button>
          </div>
        ) : !panel ? (
          <p role="status" className="m-0 text-[14px] text-[#5B6B80]">Loading this panel…</p>
        ) : (
          <>
            <div>
              <h1 className="m-0 text-[26px] font-bold tracking-[-0.01em]">{panel.name}</h1>
              <p className="m-0 mt-1 text-[14px] text-[#475569]">
                {[kindLabel(panel.kind, panel.signIn), panel.kind === "installer" ? (panel.plan ? PLAN[panel.plan] ?? panel.plan : "No plan") : null, panel.address, panel.email].filter(Boolean).join(" · ")}
              </p>
              {panel.jobs.length > 1 && <p className="m-0 mt-1 text-[13px] text-[#5B6B80]">Contact choices are from the newest of {panel.jobs.length === 20 ? "20 or more" : panel.jobs.length} jobs.</p>}
            </div>
            <p className="m-0 rounded-[12px] border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-[14px] text-[#1E3A8A]">View only for now. This is how the portals treat this account today.</p>
            {off.length > 0 && (
              <p className="m-0 rounded-[12px] border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[14px] text-[#713F12]">
                Switched off for all AI, whatever the levels below say: {off.join(", ")}.
              </p>
            )}
            {GROUPS.map((g) => {
              const rows = panel.rows.filter((r) => r.group === g.key).map((r) => withAi(r, aiState));
              if (!rows.length) return null;
              return (
                <section key={g.key} aria-labelledby={`cp-${g.key}`} className="rounded-[16px] border border-[#E3E8EF] bg-white p-4 md:p-5">
                  <h2 id={`cp-${g.key}`} className="m-0 pb-3 text-[16px] font-bold">{g.title}</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] table-fixed border-collapse text-left text-[14px]">
                      <thead>
                        <tr className="border-b border-[#E3E8EF] bg-[#F8FAFC] text-[12.5px] text-[#475569]">
                          <th scope="col" className="w-[28%] px-3 py-2.5 font-semibold">Control</th>
                          <th scope="col" className="w-[20%] px-3 py-2.5 font-semibold">In force</th>
                          <th scope="col" className="w-[18%] px-3 py-2.5 font-semibold">Decided by</th>
                          <th scope="col" className="px-3 py-2.5 font-semibold">Why</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => {
                          const hint = bind(r.key, CONTROL_HINTS[r.key]);
                          return (
                          <tr key={r.key} className="border-b border-[#EEF2F6] last:border-b-0">
                            <th scope="row" className="px-3 py-2.5 font-semibold">
                              {hint.description ? (
                                <span tabIndex={0} {...hint.props} className="cursor-help rounded-[4px] underline decoration-[#94A3B8] decoration-dotted underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]">
                                  {r.label}
                                  {hint.description}
                                </span>
                              ) : r.label}
                            </th>
                            <td className="px-3 py-2.5">
                              {r.value === null ? <span className="text-[#5B6B80]">…</span> : (
                                <span className={`inline-block rounded-full border px-2.5 py-[3px] text-[12.5px] font-semibold ${TONE[r.value] ?? PLAIN}`}>{r.value}</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5">{SOURCE_LABEL[r.source]}</td>
                            <td className="px-3 py-2.5 text-[#475569]">{r.why}</td>
                          </tr>
                        );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              );
            })}
            {bubble}
            <section aria-labelledby="cp-history" className="rounded-[16px] border border-[#E3E8EF] bg-white p-4 md:p-5">
              <h2 id="cp-history" className="m-0 text-[16px] font-bold">History</h2>
              {panel.changes.length === 0 ? (
                <p className="m-0 mt-2 text-[14px] text-[#475569]">No settings changed on this panel. It was created {when(panel.createdAt)}.</p>
              ) : (
                <ul className="m-0 mt-2 flex list-none flex-col p-0">
                  {panel.changes.map((c) => (
                    <li key={c.id} className="border-t border-[#EEF2F6] py-2.5 text-[14px]">
                      <span className="block font-semibold">{c.control}: {c.oldValue ?? "default"} to {c.newValue ?? "default"}</span>
                      <span className="block text-[13px] text-[#5B6B80]">{c.setBy === "easylink" ? "EasyLink" : "Account holder"}, {when(c.createdAt)}{c.reason ? `. ${c.reason}` : ""}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
