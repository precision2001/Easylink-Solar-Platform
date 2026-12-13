"use client";

import { useState } from "react";

/** Runs the EasyLink roof designer on this lead's address and shows the layout (P3-12). */
export function LeadRoofDesign({ leadId }: { leadId: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [msg, setMsg] = useState<string | null>(null);
  const [summary, setSummary] = useState<{ panelCount?: number; systemKw?: number; orientation?: string } | null>(null);
  const [stamp, setStamp] = useState(0);

  async function run() {
    setState("busy");
    setMsg(null);
    for (let attempt = 0; attempt < 6; attempt++) {
      const r = await fetch(`/api/installers/leads/${leadId}/roof-design`, { method: "POST" });
      const b = await r.json().catch(() => ({}));
      if (r.status === 202) { await new Promise((x) => setTimeout(x, 8000)); continue; }
      if (!r.ok) { setState("error"); setMsg(b?.message || "The roof designer couldn't finish."); return; }
      const d = b?.data ?? {};
      if (d.status && d.status !== "READY") { setState("error"); setMsg(d.message || "No roof found at this address."); return; }
      setSummary({ panelCount: d.panelCount, systemKw: d.systemKw, orientation: d.orientation });
      setStamp(Date.now());
      setState("done");
      return;
    }
    setState("error");
    setMsg("Still designing. Try again in a minute.");
  }

  return (
    <div className="mt-3 rounded-xl border border-[#DCE2EE] bg-white p-3 text-[13px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>Roof design</strong>
        <button type="button" className="rounded-lg border border-[#DCE2EE] px-3 py-1 font-semibold disabled:opacity-50" disabled={state === "busy"} onClick={run}>
          {state === "busy" ? "Designing… (up to 2 minutes)" : state === "done" ? "Design again" : "Design this roof"}
        </button>
      </div>
      {msg && <p className="m-0 mt-1 text-[#B42318]">{msg}</p>}
      {state === "done" && (
        <>
          {summary && <p className="m-0 mt-1">{summary.panelCount ?? "?"} panels · {summary.systemKw ?? "?"} kW{summary.orientation ? ` · ${summary.orientation}` : ""}</p>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/installers/leads/${leadId}/roof-design/large?t=${stamp}`} alt="Roof layout from the EasyLink roof designer" className="mt-2 w-full rounded-lg" />
        </>
      )}
    </div>
  );
}
