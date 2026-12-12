"use client";

import { useEffect, useState } from "react";

/**
 * Customer portal, My Project: sign the STC assignment form(s) for the
 * installed system. Shown only when there is something to sign or already
 * signed. The customer types their name and ticks agree; the backend records
 * exactly what they saw, when, and from where.
 */

type Form = {
  leadId: string;
  reference: string | null;
  form: "stc_solar" | "stc_battery";
  status: "to_sign" | "signed" | "after_install";
  signedAt: string | null;
  typedName: string | null;
  details: {
    title?: string;
    address?: string | null;
    owner?: string;
    installer?: string | null;
    quote?: string;
    systemKw?: number | null;
    panelCount?: number | null;
    batteryKwh?: number | null;
    discountCents?: number;
    declaration?: string;
  };
};

const money = (c?: number) => "$" + ((c ?? 0) / 100).toLocaleString("en-AU", { minimumFractionDigits: 2 });

function SignCard({ f, onSigned }: { f: Form; onSigned: () => void }) {
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const d = f.details;

  async function sign() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/customers/signing/${f.leadId}/${f.form}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ typedName: name.trim(), agree: true }),
      });
      const b = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(b?.message || "Couldn't sign the form");
      onSigned();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't sign the form");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="rounded-[14px] border border-[#E3E8EF] bg-white p-5 text-[#0F172A]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 text-[17px] font-bold">{d.title ?? "STC assignment form"}</h3>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-extrabold ${
            f.status === "signed" ? "bg-[#DCFCE7] text-[#14532D]" : f.status === "to_sign" ? "bg-[#FEF3C7] text-[#78350F]" : "bg-[#EEF1F7] text-[#39445A]"
          }`}
        >
          {f.status === "signed" ? "Signed" : f.status === "to_sign" ? "Ready to sign" : "After installation"}
        </span>
      </div>
      <dl className="mt-3 grid gap-x-6 gap-y-1 text-[13.5px] sm:grid-cols-2">
        <div><dt className="inline text-[#5B6B80]">Owner: </dt><dd className="inline">{d.owner}</dd></div>
        <div><dt className="inline text-[#5B6B80]">Address: </dt><dd className="inline">{d.address ?? "—"}</dd></div>
        {d.systemKw != null && (
          <div><dt className="inline text-[#5B6B80]">System: </dt><dd className="inline">{d.systemKw} kW{d.panelCount ? ` · ${d.panelCount} panels` : ""}</dd></div>
        )}
        {d.batteryKwh != null && <div><dt className="inline text-[#5B6B80]">Battery: </dt><dd className="inline">{d.batteryKwh} kWh</dd></div>}
        <div><dt className="inline text-[#5B6B80]">Discount on your quote: </dt><dd className="inline">{money(d.discountCents)}</dd></div>
        <div><dt className="inline text-[#5B6B80]">Quote: </dt><dd className="inline">{d.quote}{d.installer ? ` · installed by ${d.installer}` : ""}</dd></div>
      </dl>
      <p className="mt-3 rounded-lg bg-[#F8FAFD] p-3 text-[13px] leading-relaxed text-[#334155]">{d.declaration}</p>
      {f.status === "signed" && (
        <p className="mt-2 text-[13px] text-[#14532D]">
          Signed by {f.typedName} on{" "}
          {f.signedAt && new Date(f.signedAt).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short", timeZone: "Australia/Sydney" })}.
        </p>
      )}
      {f.status === "after_install" && <p className="mt-2 text-[13px] text-[#5B6B80]">You can sign this once your system is installed.</p>}
      {f.status === "to_sign" && (
        <div className="mt-3 flex flex-col gap-2">
          <label className="flex items-start gap-2 text-[13.5px]">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1" />
            I have read the declaration above and agree to it.
          </label>
          <label className="text-[13px] text-[#5B6B80]">
            Type your full name to sign
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 block h-11 w-full max-w-[360px] rounded-lg border border-[#CBD5E1] px-3 text-[15px] text-[#0F172A]"
              autoComplete="name"
            />
          </label>
          {error && <p className="m-0 text-[13px] text-[#B91C1C]">{error}</p>}
          <button
            type="button"
            disabled={!agree || name.trim().length < 2 || busy}
            onClick={() => void sign()}
            className="h-11 w-fit rounded-xl bg-[#F68A0A] px-5 text-[14px] font-extrabold text-[#1A1208] disabled:opacity-40"
          >
            {busy ? "Signing…" : "Sign the form"}
          </button>
        </div>
      )}
    </article>
  );
}

export function CustomerStcSigning() {
  const [forms, setForms] = useState<Form[] | null>(null);

  function load() {
    fetch("/api/customers/signing", { cache: "no-store" })
      .then(async (r) => (r.ok ? ((await r.json()).data as Form[]) : []))
      .then(setForms)
      .catch(() => setForms([]));
  }
  useEffect(load, []);

  if (!forms || forms.length === 0) return null;
  return (
    <section aria-label="Forms to sign" className="flex flex-col gap-3">
      <h2 className="m-0 mt-2 font-source-sans text-[20px] font-bold text-white">Forms to sign</h2>
      {forms.map((f) => (
        <SignCard key={`${f.leadId}-${f.form}`} f={f} onSigned={load} />
      ))}
    </section>
  );
}
