"use client";

import Link from "next/link";
import { useState } from "react";
import { State } from "./Shell";
import { JobAiDecisions } from "./JobAiDecisions";
import { day, useLive } from "./useLive";

type Ref = { type: string; id: string };
type Proposal = {
  id: string;
  title: string;
  agentName: string | null;
  subject: Ref | null;
  action: "update_record" | "create_task" | string;
  input: Record<string, unknown> | null;
  reasoning: string;
  createdAt: string;
  dueAt: string;
};

const FIELD_LABEL: Record<string, string> = { status: "Status", notes: "Notes", projectPhase: "Project step" };
const TASK_FIELDS: [string, string][] = [["title", "Task"], ["details", "Details"], ["due", "Due"]];

const jobLink = (s: Ref | null) => (s?.type === "lead" ? `/installers/dashboard/customers/record/${encodeURIComponent(s.id)}` : null);
const show = (v: unknown) => (v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v));

/** Turn what was typed back into the original value's kind, so an unchanged field stays exactly as proposed. */
function typed(original: unknown, text: string): unknown {
  if (show(original) === text) return original;
  if (typeof original === "number") {
    const n = Number(text);
    return Number.isFinite(n) && text.trim() !== "" ? n : text;
  }
  if (typeof original === "boolean") return text.trim().toLowerCase() === "true";
  return text;
}

/** The parts of a proposal a person can edit: a record change's fields, or a task's title, details and due date. */
function editable(p: Proposal): [string, string][] {
  if (p.action === "create_task") return TASK_FIELDS;
  const fields = (p.input?.fields ?? {}) as Record<string, unknown>;
  return Object.keys(fields).map((k) => [k, FIELD_LABEL[k] ?? k]);
}

function valueOf(p: Proposal, key: string): unknown {
  return p.action === "create_task" ? p.input?.[key] : ((p.input?.fields ?? {}) as Record<string, unknown>)[key];
}

function withEdits(p: Proposal, draft: Record<string, string>): Record<string, unknown> | undefined {
  const changed = Object.entries(draft).filter(([k, v]) => show(valueOf(p, k)) !== v);
  if (!changed.length || !p.input) return undefined;
  if (p.action === "create_task") {
    const next: Record<string, unknown> = { ...p.input };
    for (const [k, v] of changed) next[k] = v.trim() === "" && k === "due" ? undefined : v;
    return next;
  }
  const fields = { ...((p.input.fields ?? {}) as Record<string, unknown>) };
  for (const [k, v] of changed) fields[k] = typed(fields[k], v);
  return { ...p.input, fields };
}

function ProposalCard({ p, onDone }: { p: Proposal; onDone: (msg: string) => void }) {
  const [mode, setMode] = useState<"view" | "edit" | "reject" | "ask">("view");
  const [draft, setDraft] = useState<Record<string, string>>(() => Object.fromEntries(editable(p).map(([k]) => [k, show(valueOf(p, k))])));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const link = jobLink(p.subject);

  async function send(path: "approve" | "reject", body: unknown, done: string) {
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/installers/ai/my/inbox/${encodeURIComponent(p.id)}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "That didn't go through");
      const status = b?.data?.status;
      if (path === "approve" && status && status !== "executed") throw new Error(b?.data?.message || b?.data?.policy?.reasons?.[0] || "The change was stopped by a rule");
      onDone(done);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "That didn't go through");
    } finally {
      setBusy(false);
    }
  }

  const fields = editable(p);
  return (
    <li className="border-t border-[#EEF1F7] py-3 text-[13px]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <strong>{p.title}</strong>
        <span className="text-[12px] text-[#5A6478]">
          {p.agentName ?? "EasyLink AI"} · {day(p.createdAt)} · decide by {day(p.dueAt)}
        </span>
      </div>
      <p className="m-0 mt-1 text-[#334155]">{p.reasoning}</p>

      {mode !== "edit" && fields.length > 0 && (
        <dl className="m-0 mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-lg bg-[#F7F9FC] p-2.5">
          {fields.map(([k, label]) => (
            <div key={k} className="contents">
              <dt className="font-semibold text-[#5A6478]">{label}</dt>
              <dd className="m-0 whitespace-pre-wrap">{show(valueOf(p, k)) || "—"}</dd>
            </div>
          ))}
        </dl>
      )}

      {mode === "edit" && (
        <div className="mt-2 grid gap-2 rounded-lg bg-[#F7F9FC] p-2.5">
          {fields.map(([k, label]) => (
            <label key={k} className="grid gap-1">
              <span className="font-semibold text-[#5A6478]">{label}</span>
              {k === "details" || k === "notes" ? (
                <textarea rows={3} value={draft[k] ?? ""} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} className="rounded-lg border border-[#DCE2EE] bg-white px-2.5 py-1.5" />
              ) : (
                <input type={k === "due" ? "date" : "text"} value={k === "due" ? (draft[k] ?? "").slice(0, 10) : draft[k] ?? ""} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} className="rounded-lg border border-[#DCE2EE] bg-white px-2.5 py-1.5" />
              )}
            </label>
          ))}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => send("approve", { input: withEdits(p, draft) }, "Approved with your changes.")} className="rounded-lg bg-[#1E3A8A] px-3 py-1.5 font-semibold text-white disabled:opacity-50">
              Save and approve
            </button>
            <button type="button" disabled={busy} onClick={() => setMode("view")} className="rounded-lg border border-[#DCE2EE] bg-white px-3 py-1.5 font-semibold">Cancel</button>
          </div>
        </div>
      )}

      {mode === "reject" && (
        <div className="mt-2 grid gap-2 rounded-lg bg-[#F7F9FC] p-2.5">
          <label className="grid gap-1">
            <span className="font-semibold text-[#5A6478]">Why not? The AI learns from this.</span>
            <textarea rows={2} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} className="rounded-lg border border-[#DCE2EE] bg-white px-2.5 py-1.5" />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || reason.trim().length < 2} onClick={() => send("reject", { reason: reason.trim() }, "Rejected. Your reason is recorded.")} className="rounded-lg bg-[#B42318] px-3 py-1.5 font-semibold text-white disabled:opacity-50">
              Reject
            </button>
            <button type="button" disabled={busy} onClick={() => setMode("view")} className="rounded-lg border border-[#DCE2EE] bg-white px-3 py-1.5 font-semibold">Cancel</button>
          </div>
        </div>
      )}

      {mode === "view" || mode === "ask" ? (
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => send("approve", {}, "Approved. The change is made.")} className="rounded-lg bg-[#1E3A8A] px-3 py-1.5 font-semibold text-white disabled:opacity-50">Approve</button>
          {fields.length > 0 && <button type="button" disabled={busy} onClick={() => setMode("edit")} className="rounded-lg border border-[#DCE2EE] bg-white px-3 py-1.5 font-semibold">Edit</button>}
          <button type="button" disabled={busy} onClick={() => setMode("reject")} className="rounded-lg border border-[#DCE2EE] bg-white px-3 py-1.5 font-semibold">Reject</button>
          {p.subject?.type === "lead" && (
            <button type="button" aria-expanded={mode === "ask"} onClick={() => setMode(mode === "ask" ? "view" : "ask")} className="rounded-lg border border-[#DCE2EE] bg-white px-3 py-1.5 font-semibold">
              Ask why
            </button>
          )}
          {link && <Link href={link} className="self-center text-[12.5px]">Open the job</Link>}
        </div>
      ) : null}
      {mode === "ask" && p.subject?.type === "lead" && <JobAiDecisions leadId={p.subject.id} compact />}
      {err && <p role="alert" className="m-0 mt-2 text-[12.5px] text-[#B42318]">{err}</p>}
    </li>
  );
}

/**
 * EasyLink AI's proposals on the installer's own jobs (AI platform
 * /v1/ai/my/inbox). The installer approves, edits then approves, or rejects.
 * An approval runs with the installer's own sign-in, so it can only do what
 * they could do themselves. Messages, bookings, assignments, invoices and
 * won/lost stay with EasyLink staff and never appear here.
 */
export function AiProposals() {
  const { data, error, reload } = useLive<Proposal[]>("/api/installers/ai/my/inbox");
  const [msg, setMsg] = useState<string | null>(null);
  const list = data ?? [];
  return (
    <section aria-labelledby="ai-prop-h" className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="ai-prop-h" className="m-0 text-[15px] font-bold">AI proposals on your jobs</h2>
        {data && <span className="text-[12px] text-[#5A6478]">{list.length} waiting</span>}
      </div>
      <p className="m-0 mt-1 text-[12.5px] text-[#5A6478]">Changes EasyLink AI wants to make on your jobs. Nothing happens until you approve. Approving runs as you, so it can only do what you could do yourself.</p>
      {msg && <p role="status" className="m-0 mt-2 text-[13px] font-semibold text-[#1E3A8A]">{msg}</p>}
      <div className="mt-2">
        <State error={error} loading={!data && !error} empty={!!data && list.length === 0} emptyText="Nothing waiting. When the AI suggests a change on one of your jobs, it shows here for you to decide." />
      </div>
      {list.length > 0 && (
        <ul className="m-0 list-none p-0">
          {list.map((p) => (
            <ProposalCard
              key={p.id}
              p={p}
              onDone={(m) => {
                setMsg(m);
                reload();
              }}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
