"use client";

import { useEffect, useState } from "react";

/** How I get portal notifications besides the bell. */
export function MyNotifications() {
  const [p, setP] = useState<{ emailOn: boolean; smsOn: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch("/api/installers/org/me/notifications", { cache: "no-store" })
      .then(async (r) => (r.ok ? (await r.json()).data : null))
      .then(setP)
      .catch(() => setP(null));
  }, []);
  if (!p) return null;
  async function save(next: { emailOn: boolean; smsOn: boolean }) {
    setBusy(true);
    try {
      const r = await fetch("/api/installers/org/me/notifications", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
      if (r.ok) setP((await r.json()).data);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="mx-auto mt-4 max-w-[1180px] rounded-2xl border border-[#DCE2EE] bg-white p-4 text-[#0B1324]">
      <h2 className="m-0 text-[16px] font-bold">Your notifications</h2>
      <p className="m-0 mt-1 text-[13px] text-[#5A6478]">New job offers, reviews, signed forms and licence reminders always show in the bell. Choose how else to get them.</p>
      <div className="mt-3 flex flex-wrap gap-6">
        {([["emailOn", "Email"], ["smsOn", "Text message"]] as const).map(([k, label]) => (
          <label key={k} className="flex items-center gap-2 text-[14px]">
            <input type="checkbox" disabled={busy} checked={p[k]} onChange={(e) => void save({ ...p, [k]: e.target.checked })} />
            {label}
          </label>
        ))}
      </div>
    </section>
  );
}
