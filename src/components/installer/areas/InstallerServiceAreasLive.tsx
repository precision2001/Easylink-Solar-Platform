"use client";

import { useEffect, useState } from "react";

/**
 * Installer Portal: Service areas on real data. The suburbs, postcodes or
 * regions EasyLink matches job offers against. Saved to the installer's
 * account; Job offers use the same list.
 */
export function InstallerServiceAreasLive() {
  const [areas, setAreas] = useState<string[] | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/installers/service-areas", { cache: "no-store" })
      .then(async (r) => (r.ok ? ((await r.json()).data as string[]) : []))
      .then(setAreas)
      .catch(() => setAreas([]));
  }, []);

  async function save(next: string[]) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/installers/service-areas", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regions: next }),
      });
      const b = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(b?.message || "Couldn't save");
      setAreas(b.data as string[]);
      setMsg({ ok: true, text: "Saved. Job offers will be matched to these areas." });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Couldn't save" });
    } finally {
      setBusy(false);
    }
  }

  function add() {
    const parts = draft.split(/[,;\n]+/).map((s) => s.trim().replace(/\s+/g, " ")).filter((s) => s.length >= 2);
    if (!parts.length || !areas) return;
    setDraft("");
    void save([...new Set([...areas, ...parts])]);
  }

  return (
    <section className="mx-auto mb-4 max-w-[1180px] rounded-2xl border border-[#DCE2EE] bg-white p-4 text-[#0B1324]">
      <h2 className="m-0 text-[16px] font-bold">Your service areas</h2>
      <p className="m-0 mt-1 text-[13px] text-[#5A6478]">Suburbs, postcodes or regions you install in. EasyLink only offers you jobs here.</p>
      {areas === null ? (
        <p className="text-[13px] text-[#5A6478]">Loading…</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {areas.length === 0 && <span className="text-[13px] text-[#78350F]">No areas yet, so you won&apos;t get job offers.</span>}
          {areas.map((a) => (
            <span key={a} className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF1F7] px-3 py-1 text-[13px] font-semibold">
              {a}
              <button type="button" aria-label={`Remove ${a}`} disabled={busy} className="font-extrabold text-[#5A6478]" onClick={() => void save(areas.filter((x) => x !== a))}>
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") add();
          }}
          placeholder="e.g. Ryde 2112, Parramatta, 2150"
          className="h-10 min-w-[280px] flex-1 rounded-lg border border-[#CBD5E1] px-3 text-[14px]"
        />
        <button type="button" disabled={busy || !draft.trim()} onClick={add} className="h-10 rounded-lg bg-[#F68A0A] px-4 text-[13.5px] font-bold text-[#1A1208] disabled:opacity-40">
          Add
        </button>
      </div>
      {msg && <p className={`m-0 mt-2 text-[12.5px] ${msg.ok ? "text-[#047857]" : "text-[#B91C1C]"}`}>{msg.text}</p>}
    </section>
  );
}
