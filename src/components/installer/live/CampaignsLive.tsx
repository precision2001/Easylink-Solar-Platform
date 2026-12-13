"use client";

import { useEffect, useState } from "react";
import { LiveShell, State } from "./Shell";
import { day, useLive } from "./useLive";

type D = {
  restDays: number; maxRecipients: number; skipLabels: Record<string, string>;
  leadStatuses: { status: string; count: number }[];
  campaigns: { id: string; name: string; channel: string; subject: string | null; body: string; statuses: string[]; status: string; sentAt: string | null; sentCount: number; skipped: Record<string, number> | null; createdAt: string }[];
};
type Preview = { willSend: number; eligible: number; skipped: Record<string, number>; overLimit: number };

const input = "rounded-lg border border-[#DCE2EE] px-2 py-1.5 text-[13px]";
const primary = "rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-[13px] font-semibold text-white disabled:opacity-50";
const pretty = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ");

/** Email and SMS campaigns to your own leads, inside consent and contact limits. */
export function CampaignsLive() {
  const { data, error, reload } = useLive<D>("/api/installers/campaigns");
  const [f, setF] = useState({ name: "", channel: "email", subject: "", body: "Hi {first},\n\n", statuses: [] as string[] });
  const [pv, setPv] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setPv(null);
    fetch("/api/installers/campaigns/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ channel: f.channel, statuses: f.statuses }) })
      .then((r) => r.json()).then((b) => live && b?.data && setPv(b.data)).catch(() => undefined);
    return () => { live = false; };
  }, [f.channel, f.statuses]);

  async function call(url: string, body?: unknown) {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const b = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(b?.message || "That didn't go through");
    return b.data;
  }

  async function saveAndSend(send: boolean) {
    setBusy(true);
    setMsg(null);
    try {
      const created = await call("/api/installers/campaigns", { ...f, subject: f.channel === "email" ? f.subject : null });
      if (send) {
        if (!window.confirm(`Send "${f.name}" now to ${pv?.willSend ?? 0} people? This can't be undone.`)) { setMsg("Saved as a draft."); reload(); return; }
        const r = await call(`/api/installers/campaigns/${created.id}/send`);
        setMsg(`Sent to ${r.sent} people.`);
      } else setMsg("Saved as a draft.");
      setF({ name: "", channel: f.channel, subject: "", body: "Hi {first},\n\n", statuses: f.statuses });
      reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "That didn't go through");
    } finally {
      setBusy(false);
    }
  }

  async function sendDraft(id: string, name: string) {
    if (!window.confirm(`Send "${name}" now? This can't be undone.`)) return;
    setBusy(true);
    try {
      const r = await call(`/api/installers/campaigns/${id}/send`);
      setMsg(`Sent to ${r.sent} people.`);
      reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "That didn't go through");
    } finally {
      setBusy(false);
    }
  }

  const smsLen = f.channel === "sms" ? f.body.length + 60 : 0;

  return (
    <LiveShell eyebrow="Communication" title="Campaigns" intro={`Email or text your own leads. Only people who said yes to that channel get it, nobody gets more than one campaign in ${data?.restDays ?? 7} days, and every message names your business and has an unsubscribe link.`}>
      <State error={error} loading={!data && !error} />
      {msg && <p role="status" className="m-0 text-[13px] font-semibold text-[#1E3A8A]">{msg}</p>}
      {data && (
        <>
          <section aria-labelledby="new-h" className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
            <h2 id="new-h" className="m-0 text-[15px] font-bold">New campaign</h2>
            <div className="mt-2 grid gap-2 md:grid-cols-2">
              <label className="flex flex-col gap-1 text-[13px]"><span className="font-semibold">Name (only you see it)</span><input className={input} value={f.name} maxLength={120} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
              <fieldset className="flex items-end gap-3 text-[13px]"><legend className="mb-1 font-semibold">Send by</legend>
                {["email", "sms"].map((c) => <label key={c} className="flex items-center gap-1"><input type="radio" name="ch" checked={f.channel === c} onChange={() => setF({ ...f, channel: c })} />{c === "email" ? "Email" : "Text message"}</label>)}
              </fieldset>
              <div className="md:col-span-2 text-[13px]"><span className="font-semibold">Who</span>
                <div className="mt-1 flex flex-wrap gap-2">
                  {data.leadStatuses.length === 0 && <span className="text-[#5A6478]">You have no leads yet.</span>}
                  {data.leadStatuses.map((s) => (
                    <label key={s.status} className="flex items-center gap-1 rounded-full border border-[#DCE2EE] px-2.5 py-1">
                      <input type="checkbox" checked={f.statuses.includes(s.status)} onChange={(e) => setF({ ...f, statuses: e.target.checked ? [...f.statuses, s.status] : f.statuses.filter((x) => x !== s.status) })} />
                      {pretty(s.status)} ({s.count})
                    </label>
                  ))}
                </div>
                <span className="text-[12px] text-[#5A6478]">Tick none for all your leads.</span>
              </div>
              {f.channel === "email" && <label className="flex flex-col gap-1 text-[13px] md:col-span-2"><span className="font-semibold">Subject</span><input className={input} value={f.subject} maxLength={150} onChange={(e) => setF({ ...f, subject: e.target.value })} /></label>}
              <label className="flex flex-col gap-1 text-[13px] md:col-span-2"><span className="font-semibold">Message ({"{first}"} is their first name)</span>
                <textarea className={`${input} min-h-[120px]`} value={f.body} maxLength={f.channel === "sms" ? 400 : 2000} onChange={(e) => setF({ ...f, body: e.target.value })} />
                {f.channel === "sms" && <span className="text-[12px] text-[#5A6478]">About {smsLen} characters with your business name and the opt-out link ({Math.ceil(smsLen / 153)} SMS each).</span>}
              </label>
            </div>
            {pv && (
              <p className="m-0 mt-2 text-[13px]"><strong>{pv.willSend} people</strong> will get it.
                {Object.entries(pv.skipped).map(([k, n]) => ` ${n} held back: ${data.skipLabels[k] ?? k}.`).join("")}
                {pv.overLimit ? ` ${pv.overLimit} more wait for the next send (limit ${data.maxRecipients}).` : ""}</p>
            )}
            <div className="mt-2 flex gap-2">
              <button type="button" className={primary} disabled={busy || !f.name.trim() || f.body.trim().length < 5 || !pv?.willSend} onClick={() => saveAndSend(true)}>Send now</button>
              <button type="button" className="rounded-lg border border-[#DCE2EE] px-3 py-1.5 text-[13px] font-semibold" disabled={busy || !f.name.trim()} onClick={() => saveAndSend(false)}>Save draft</button>
            </div>
          </section>

          <section aria-labelledby="past-h" className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
            <h2 id="past-h" className="m-0 text-[15px] font-bold">Your campaigns</h2>
            {data.campaigns.length === 0 ? <p className="m-0 mt-2 text-[13px] text-[#5A6478]">None yet.</p> : (
              <ul className="m-0 mt-2 list-none p-0 text-[13px]">
                {data.campaigns.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-2 border-t border-[#EEF1F7] py-2">
                    <span className="grow"><strong>{c.name}</strong> · {c.channel === "sms" ? "Text" : "Email"}{c.subject ? ` · ${c.subject}` : ""}</span>
                    {c.status === "sent" ? <span>Sent {day(c.sentAt)} to {c.sentCount}{c.skipped && Object.keys(c.skipped).length ? ` · ${Object.values(c.skipped).reduce((a, b) => a + b, 0)} held back` : ""}</span>
                      : c.status === "draft" ? <button type="button" className="rounded-lg border border-[#DCE2EE] px-2.5 py-1 font-semibold" disabled={busy} onClick={() => sendDraft(c.id, c.name)}>Send now</button>
                        : <span>Sending…</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </LiveShell>
  );
}
