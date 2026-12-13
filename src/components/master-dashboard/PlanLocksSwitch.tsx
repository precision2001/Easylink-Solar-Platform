"use client";

import { useEffect, useState } from "react";

/** Ops: switch plan locks on or off. Off: every installer sees every page. On: Pro and Elite pages need that plan. */
export function PlanLocksSwitch() {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/admin/memberships/plan-locks", { cache: "no-store" }).then((r) => r.json()).then((b) => setOn(b?.data?.on === true)).catch(() => setErr("Couldn't load the plan locks setting"));
  }, []);
  async function flip() {
    const next = !on;
    if (!window.confirm(next ? "Switch plan locks on? Installers without Pro or Elite lose those pages straight away (customers, quotes, designer, phone, inbox, campaigns, AI agents)." : "Switch plan locks off? Every installer can use every page.")) return;
    setBusy(true);
    try {
      const r = await fetch("/api/admin/memberships/plan-locks", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ on: next }) });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "That didn't save");
      setOn(b.data.on === true);
    } catch (e) { setErr(e instanceof Error ? e.message : "That didn't save"); } finally { setBusy(false); }
  }
  return (
    <section aria-labelledby="pl-h" className="flex w-full flex-wrap items-center gap-3 rounded-[14px] border border-[#E3E8EF] bg-white p-3">
      <div className="grow">
        <h2 id="pl-h" className="m-0 text-[15px] font-bold text-[#0F172A]">Plan locks</h2>
        <p className="m-0 text-[13px] text-[#475569]">{on == null ? "Loading…" : on ? "On: Pro and Elite pages need that plan (POL-PLAN-01)." : "Off: every installer can use every page, whatever their plan."}</p>
        {err && <p role="alert" className="m-0 text-[13px] text-[#991B1B]">{err}</p>}
      </div>
      <button type="button" role="switch" aria-checked={on === true} disabled={busy || on == null} onClick={flip}
        className={`rounded-full px-4 py-1.5 text-[13px] font-semibold ${on ? "bg-[#1E3A8A] text-white" : "border border-[#CBD5E1] bg-white"}`}>{on ? "On · switch off" : "Off · switch on"}</button>
    </section>
  );
}
