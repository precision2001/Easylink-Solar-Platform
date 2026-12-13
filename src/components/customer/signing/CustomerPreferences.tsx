"use client";

import { useEffect, useState } from "react";

/** Customer portal: how EasyLink and installers may contact you, and whether your details are shared with installers. */

type Prefs = { calls: boolean; sms: boolean; email: boolean; shareInstallers: boolean | null; updatedAt: string | null };

const ROWS: [keyof Omit<Prefs, "updatedAt">, string, string][] = [
  ["calls", "Phone calls", "About your quote and installation. Calls may be recorded; you'll hear a notice first."],
  ["sms", "Text messages", "Appointment reminders and updates."],
  ["email", "Email", "Quotes, documents, updates and a review request after installation."],
  ["shareInstallers", "Share my details with installers", "So an accredited installer can quote, plan and install your system. Before they accept the job, installers only see your area and system."],
];

export function CustomerPreferences() {
  const [p, setP] = useState<Prefs | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/customers/consent", { cache: "no-store" })
      .then(async (r) => (r.ok ? ((await r.json()).data as Prefs | null) : null))
      .then(setP)
      .catch(() => setP(null));
  }, []);

  if (!p) return null;

  async function save(next: Prefs) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/customers/consent", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ calls: next.calls, sms: next.sms, email: next.email, shareInstallers: next.shareInstallers ?? true }),
      });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "Couldn't save");
      setP({ ...next, shareInstallers: next.shareInstallers ?? true, updatedAt: b.data?.updatedAt ?? null });
      setMsg("Saved.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Couldn't save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Contact and privacy preferences" className="rounded-[14px] border border-[#E3E8EF] bg-white p-5 text-[#0F172A]">
      <h2 className="m-0 text-[17px] font-bold">Contact and privacy preferences</h2>
      <ul className="m-0 mt-3 flex list-none flex-col gap-3 p-0">
        {ROWS.map(([k, label, help]) => {
          const on = p[k] ?? true;
          return (
            <li key={k} className="flex items-start justify-between gap-4">
              <span>
                <b className="text-[14px]">{label}</b>
                <span className="block text-[12.5px] text-[#5B6B80]">{help}</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={label}
                disabled={busy}
                onClick={() => void save({ ...p, [k]: !on })}
                className={`relative h-7 w-12 flex-none rounded-full transition ${on ? "bg-[#047857]" : "bg-[#CBD5E1]"}`}
              >
                <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition ${on ? "left-6" : "left-1"}`} />
              </button>
            </li>
          );
        })}
      </ul>
      <p className="m-0 mt-3 text-[12px] text-[#5B6B80]">
        {msg ?? (p.updatedAt ? `Last changed ${new Date(p.updatedAt).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short", timeZone: "Australia/Sydney" })}.` : "These apply to every job on your account.")}
      </p>
    </section>
  );
}
