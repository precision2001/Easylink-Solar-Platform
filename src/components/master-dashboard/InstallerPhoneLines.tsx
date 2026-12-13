"use client";

import { useCallback, useEffect, useState } from "react";

type Line = {
  orgId: string; business: string; abn: string | null; seats: number; status: string; areaLabel: string;
  phoneNumber: string | null; requestedAt: string; lastError: string | null; declineReason: string | null;
};

const API = "/api/admin/cc/installer-phone/lines";
const LABEL: Record<string, string> = { requested: "Waiting for approval", provisioning: "Setting up", failed: "Stopped", active: "Live", declined: "Declined", released: "Released" };
const btn = "rounded-[8px] border border-[#CBD5E1] bg-white px-2.5 py-1 text-[12.5px] font-semibold disabled:opacity-50";

/** Ops: approve installer phone numbers on Amazon Connect. Each number costs money, so nothing is set up until approved here. */
export function InstallerPhoneLines() {
  const [lines, setLines] = useState<Line[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch(API, { cache: "no-store" });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "Couldn't load installer phone numbers");
      setLines(b.data as Line[]);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't load installer phone numbers");
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function act(orgId: string, action: "approve" | "decline" | "release") {
    let body: Record<string, string> = {};
    if (action !== "approve") {
      const reason = window.prompt(action === "decline" ? "Why is this request declined? The installer sees this." : "Why is this number being released? It goes back to Amazon and can't be got back.");
      if (!reason || reason.trim().length < 3) return;
      body = { reason: reason.trim() };
    }
    setBusy(orgId);
    try {
      const r = await fetch(`${API}/${orgId}/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "That didn't go through");
      setLines(b.data as Line[]);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "That didn't go through");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby="ipl-h" className="mt-5 rounded-[14px] border border-[#E3E8EF] bg-white p-4">
      <h2 id="ipl-h" className="m-0 text-[16px] font-bold text-[#0F172A]">Installer phone numbers</h2>
      <p className="mb-2 mt-1 text-[13px] text-[#475569]">
        Installers ask for a number from AI agents &amp; numbers. Approving claims an Australian number in Amazon Connect (monthly and per-minute charges apply)
        and sets up their queue, caller ID and greeting. Setting up takes up to a minute.
      </p>
      {err && <p role="alert" className="m-0 mb-2 text-[13px] font-semibold text-[#991B1B]">{err}</p>}
      {!lines && !err && <p className="m-0 text-[13px] text-[#475569]">Loading…</p>}
      {lines?.length === 0 && <p className="m-0 text-[13px] text-[#475569]">No installer has asked for a number yet.</p>}
      {lines && lines.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-[13px]">
            <thead><tr className="text-left text-[12px] text-[#475569]"><th className="py-1.5">Business</th><th>Area</th><th>Number</th><th>Status</th><th>Logins</th><th /></tr></thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.orgId} className="border-t border-[#EEF1F7] align-top">
                  <td className="py-2"><strong>{l.business}</strong>{l.abn && <div className="text-[12px] text-[#475569]">ABN {l.abn}</div>}</td>
                  <td>{l.areaLabel}</td>
                  <td>{l.phoneNumber ?? "—"}</td>
                  <td>{LABEL[l.status] ?? l.status}{l.lastError && l.status === "failed" && <div className="max-w-[320px] text-[12px] text-[#991B1B]">{l.lastError}</div>}</td>
                  <td>{l.seats}</td>
                  <td className="whitespace-nowrap text-right">
                    {l.status === "requested" && (<>
                      <button type="button" className={btn} disabled={busy === l.orgId} onClick={() => act(l.orgId, "approve")}>{busy === l.orgId ? "Setting up…" : "Approve"}</button>{" "}
                      <button type="button" className={btn} disabled={busy === l.orgId} onClick={() => act(l.orgId, "decline")}>Decline</button>
                    </>)}
                    {(l.status === "failed" || l.status === "provisioning") && <button type="button" className={btn} disabled={busy === l.orgId} onClick={() => act(l.orgId, "approve")}>{busy === l.orgId ? "Setting up…" : "Retry"}</button>}
                    {l.status === "active" && <button type="button" className={btn} disabled={busy === l.orgId} onClick={() => act(l.orgId, "release")}>Release number</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
