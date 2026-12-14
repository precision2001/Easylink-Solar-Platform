"use client";

import { useState } from "react";
import { State } from "./Shell";
import { day, useLive } from "./useLive";

type Decision = { id: string; agentName: string; summary: string; action: string | null; outcome: string; createdAt: string };

const OUTCOME: Record<string, string> = {
  executed: "Done by the AI",
  proposed: "Waiting for a person",
  denied: "Stopped by a rule",
  escalated: "Passed to EasyLink",
  no_action: "No change",
  error: "Didn't work",
};

/**
 * What EasyLink AI decided on one job, and a box to ask why (AI platform
 * /v1/ai/my/decisions and /v1/ai/my/ask, through the installer relay). Answers
 * come only from this job's record; the AI can't change anything from here.
 */
export function JobAiDecisions({ leadId, compact = false }: { leadId: string; compact?: boolean }) {
  const { data, error } = useLive<Decision[]>(`/api/installers/ai/my/decisions?type=lead&id=${encodeURIComponent(leadId)}`);
  const [q, setQ] = useState("");
  const [asking, setAsking] = useState(false);
  const [answers, setAnswers] = useState<{ q: string; a: string }[]>([]);
  const [askError, setAskError] = useState<string | null>(null);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    const question = q.trim();
    if (question.length < 3) return;
    setAsking(true);
    setAskError(null);
    try {
      const r = await fetch("/api/installers/ai/my/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ record: { type: "lead", id: leadId }, question }),
      });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "The assistant couldn't answer just now");
      setAnswers((xs) => [...xs, { q: question, a: String(b?.data?.answer ?? "") }]);
      setQ("");
    } catch (err) {
      setAskError(err instanceof Error ? err.message : "The assistant couldn't answer just now");
    } finally {
      setAsking(false);
    }
  }

  const list = data ?? [];
  return (
    <section aria-label="AI decisions on this job" className={compact ? "mt-2 rounded-xl bg-[#F7F9FC] p-3" : "rounded-2xl border border-[#DCE2EE] bg-white p-4"}>
      {!compact && <h2 className="m-0 text-[15px] font-bold">AI decisions on this job</h2>}
      {!compact && <p className="m-0 mt-1 text-[12.5px] text-[#5A6478]">What EasyLink AI did or suggested on this job, and why. Ask a question and it answers from this job's record.</p>}
      <State error={error} loading={!data && !error} empty={!!data && list.length === 0} emptyText="The AI hasn't made any decisions on this job yet." />
      {list.length > 0 && (
        <ul className="m-0 mt-2 list-none p-0 text-[13px]">
          {list.slice(0, compact ? 5 : 20).map((d) => (
            <li key={d.id} className="border-t border-[#EEF1F7] py-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <strong>{d.agentName}</strong>
                <span className="text-[12px] text-[#5A6478]">{day(d.createdAt)} · {OUTCOME[d.outcome] ?? d.outcome}</span>
              </div>
              <div className="mt-0.5 text-[#334155]">{d.summary}</div>
            </li>
          ))}
        </ul>
      )}

      {answers.length > 0 && (
        <ul className="m-0 mt-3 list-none space-y-2 p-0 text-[13px]" aria-live="polite">
          {answers.map((x, i) => (
            <li key={i} className="rounded-lg border border-[#DCE2EE] bg-white p-2.5">
              <div className="font-semibold">{x.q}</div>
              <div className="mt-1 whitespace-pre-wrap text-[#334155]">{x.a}</div>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={ask} className="mt-3 flex flex-wrap gap-2">
        <label className="sr-only" htmlFor={`ask-${leadId}`}>Ask the AI about this job</label>
        <input
          id={`ask-${leadId}`}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={500}
          placeholder="Ask why, e.g. Why did the AI move this lead?"
          className="min-w-[220px] flex-1 rounded-lg border border-[#DCE2EE] bg-white px-3 py-1.5 text-[13px]"
        />
        <button type="submit" disabled={asking || q.trim().length < 3} className="rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-[13px] font-semibold text-white disabled:opacity-50">
          {asking ? "Asking…" : "Ask"}
        </button>
      </form>
      {askError && <p role="alert" className="m-0 mt-2 text-[12.5px] text-[#B42318]">{askError}</p>}
    </section>
  );
}
