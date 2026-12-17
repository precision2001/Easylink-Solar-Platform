"use client";

import { useCallback, useEffect, useState } from "react";

type Prefs = { emailOn: boolean; smsOn: boolean };

/** How I get portal notifications besides the bell. Shows loading, a retry on failure, and a failed save. */
export function MyNotifications() {
  const [p, setP] = useState<Prefs | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [busy, setBusy] = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState("loading");
    try {
      const r = await fetch("/api/installers/org/me/notifications", { cache: "no-store" });
      if (!r.ok) throw new Error();
      setP((await r.json()).data as Prefs);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function save(next: Prefs) {
    setBusy(true);
    setSaveErr(null);
    try {
      const r = await fetch("/api/installers/org/me/notifications", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "Your change wasn't saved. Try again.");
      setP(b.data as Prefs);
    } catch (e) {
      setSaveErr(e instanceof Error ? e.message : "Your change wasn't saved. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="mn-h" className="mx-auto mt-4 max-w-[1180px] rounded-2xl border border-[#DCE2EE] bg-white p-4 text-[#0B1324]">
      <h2 id="mn-h" className="m-0 text-[16px] font-bold">Your notifications</h2>
      <p className="m-0 mt-1 text-[13px] text-[#5A6478]">New job offers, reviews, signed forms and licence reminders always show in the bell. Choose how else to get them.</p>
      {state === "loading" ? (
        <p className="m-0 mt-3 text-[13px] text-[#5A6478]" role="status">Loading your settings…</p>
      ) : state === "error" || !p ? (
        <p className="m-0 mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] text-[#7F1D1D]" role="alert">
          Couldn&apos;t load your notification settings.
          <button type="button" onClick={() => void load()} className="rounded-md border border-[#FCA5A5] bg-white px-2 py-0.5 font-semibold">Try again</button>
        </p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap gap-6">
            {([["emailOn", "Email"], ["smsOn", "Text message"]] as const).map(([k, label]) => (
              <label key={k} className="flex items-center gap-2 text-[14px]">
                <input type="checkbox" disabled={busy} checked={p[k]} onChange={(e) => void save({ ...p, [k]: e.target.checked })} />
                {label}
              </label>
            ))}
            {busy ? <span className="text-[13px] text-[#5A6478]" role="status">Saving…</span> : null}
          </div>
          {saveErr ? <p className="m-0 mt-2 text-[13px] text-[#B91C1C]" role="alert">{saveErr}</p> : null}
        </>
      )}
    </section>
  );
}
