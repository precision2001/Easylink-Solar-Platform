"use client";

import { useCallback, useEffect, useState } from "react";

type Feed = { id: string; name: string; section: string; size: string | null; unitExGstCents: number; stock: string };
type KitItem = { feedId: string | null; name: string; qty: number; unitExGstCents: number | null };
type Kit = {
  job: { address: string | null }; quote: { number: string; status: string } | null; suggested: KitItem[]; catalogue: Feed[];
  orders: { id: string; number: string; status: string; items: KitItem[]; totalExGstCents: number; createdAt: string; opsNote: string | null }[];
};
type Site = { kind: string; title: string; questions: string[]; signed: { by: string; at: string } | null }[];
type Finding = { level: "fix" | "check"; text: string };
type Comm = { data: Record<string, unknown>; findings: Finding[]; complete: boolean; recordedBy: string; updatedAt: string } | null;
type Pack = {
  system: { systemKw: number | null; batteryKwh: number | null; equipment: { name: string; qty: number }[]; inverterSerial: string | null; batterySerial: string | null };
  sections: { title: string; files: { name: string; url: string }[] }[];
  monitoring: { provider: string | null; url: string; username: string | null } | null; notes: string | null; sharedAt: string | null; missing: string[];
};

const money = (c: number | null) => (c == null ? "Price on request" : `$${(c / 100).toLocaleString("en-AU", { minimumFractionDigits: 2 })}`);
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "Australia/Sydney" }) : "");
const input = "rounded-lg border border-[#DCE2EE] px-2 py-1.5 text-[13px]";
const primary = "rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-[13px] font-semibold text-white disabled:opacity-50";
const TABS = [["kit", "Kit"], ["site", "On site"], ["comm", "Commissioning"], ["pack", "Handover pack"]] as const;

function useJob<T>(leadId: string, part: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/installers/job-paperwork/jobs/${leadId}/${part}`, { cache: "no-store" });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "Couldn't load this");
      setData(b.data as T);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load this");
    } finally {
      setLoaded(true);
    }
  }, [leadId, part]);
  useEffect(() => { void load(); }, [load]);
  return { data, setData, error, load, loaded };
}

async function send(leadId: string, part: string, method: string, body?: unknown) {
  const r = await fetch(`/api/installers/job-paperwork/jobs/${leadId}/${part}`, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const b = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(b?.message || "That didn't save");
  return b.data;
}

/** The job's paperwork on the customer record: kit, on-site sign-off, commissioning and the customer handover pack. */
export function JobPaperwork({ leadId }: { leadId: string }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("kit");
  return (
    <section aria-labelledby="jp-h" className="rounded-2xl border border-[#DCE2EE] bg-white p-4 text-[#0B1324]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="jp-h" className="m-0 text-[16px] font-bold">Job paperwork</h2>
        <div role="tablist" className="flex gap-1">
          {TABS.map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => setTab(k)}
              className={`rounded-full px-3 py-1 text-[13px] font-semibold ${tab === k ? "bg-[#1E3A8A] text-white" : "border border-[#DCE2EE]"}`}>{l}</button>
          ))}
        </div>
      </div>
      <div className="mt-3">
        {tab === "kit" && <KitTab leadId={leadId} />}
        {tab === "site" && <SiteTab leadId={leadId} />}
        {tab === "comm" && <CommTab leadId={leadId} />}
        {tab === "pack" && <PackTab leadId={leadId} />}
      </div>
    </section>
  );
}

function Msg({ text }: { text: string | null }) {
  return text ? <p role="status" className="m-0 mb-2 text-[13px] font-semibold text-[#1E3A8A]">{text}</p> : null;
}

function KitTab({ leadId }: { leadId: string }) {
  const { data, error, load } = useJob<Kit>(leadId, "kit");
  const [items, setItems] = useState<KitItem[] | null>(null);
  const [pick, setPick] = useState("");
  const [neededBy, setNeededBy] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { if (data && !items) setItems(data.suggested); }, [data, items]);
  if (error) return <p className="m-0 text-[13px] text-[#B42318]">{error}</p>;
  if (!data || !items) return <p className="m-0 text-[13px] text-[#5A6478]">Loading…</p>;
  const total = items.reduce((s, i) => s + (i.unitExGstCents ?? 0) * i.qty, 0);

  async function order() {
    if (!window.confirm(`Order ${items!.length} lines (${money(total)} ex GST) from EasyLink?`)) return;
    setBusy(true);
    setMsg(null);
    try {
      await send(leadId, "kit", "POST", { items, deliveryAddress: data!.job.address, neededBy: neededBy || null });
      setMsg("Ordered. EasyLink confirms it and the job moves to Equipment ordered.");
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "That didn't go through");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="text-[13px]">
      <Msg text={msg} />
      <p className="m-0 text-[#5A6478]">{data.quote ? `From quote ${data.quote.number}, priced at your trade price from the EasyLink Pricing Engine.` : "No quote on this job yet: add items from the catalogue."}</p>
      <table className="mt-2 w-full border-collapse">
        <thead><tr className="text-left text-[12px] text-[#5A6478]"><th className="py-1">Item</th><th className="w-20">Qty</th><th className="text-right">Each ex GST</th><th /></tr></thead>
        <tbody>
          {items.map((it, i) => (
            <tr key={i} className="border-t border-[#EEF1F7]">
              <td className="py-1.5">{it.name}{!it.feedId && <span className="ml-1 text-[12px] text-[#92400E]">(not in the Pricing Engine)</span>}</td>
              <td><input type="number" min={1} max={500} className={`${input} w-16`} value={it.qty} aria-label={`Quantity of ${it.name}`} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) } : x)))} /></td>
              <td className="text-right">{money(it.unitExGstCents)}</td>
              <td className="text-right"><button type="button" className="text-[#B42318]" onClick={() => setItems(items.filter((_, j) => j !== i))}>Remove</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 flex flex-wrap items-end gap-2">
        <select className={`${input} min-w-[280px]`} value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Add an item">
          <option value="">Add an item from the Pricing Engine…</option>
          {data.catalogue.map((f) => <option key={f.id} value={f.id}>{f.name}{f.size ? ` · ${f.size}` : ""} · {money(f.unitExGstCents)}{f.stock === "in_stock" ? " · in stock" : f.stock === "on_request" ? " · on request" : ""}</option>)}
        </select>
        <button type="button" className="rounded-lg border border-[#DCE2EE] px-3 py-1.5 font-semibold" disabled={!pick} onClick={() => {
          const f = data.catalogue.find((x) => x.id === pick);
          if (f) setItems([...items, { feedId: f.id, name: f.name, qty: 1, unitExGstCents: f.unitExGstCents }]);
          setPick("");
        }}>Add</button>
        <label className="ml-auto flex flex-col gap-1"><span className="font-semibold">Needed by</span><input type="date" className={input} value={neededBy} onChange={(e) => setNeededBy(e.target.value)} /></label>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <strong>Total {money(total)} ex GST</strong>
        <button type="button" className={primary} disabled={busy || !items.length} onClick={order}>Order kit from EasyLink</button>
      </div>
      {data.orders.length > 0 && (
        <ul className="m-0 mt-3 list-none p-0">
          {data.orders.map((o) => (
            <li key={o.id} className="flex flex-wrap justify-between gap-2 border-t border-[#EEF1F7] py-2">
              <span><strong>{o.number}</strong> · {o.items.length} lines · {money(o.totalExGstCents)} ex GST · ordered {day(o.createdAt)}</span>
              <span className="font-semibold capitalize">{o.status}{o.opsNote ? ` · ${o.opsNote}` : ""}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SiteTab({ leadId }: { leadId: string }) {
  const { data, error, setData } = useJob<Site>(leadId, "site");
  const [open, setOpen] = useState<string | null>(null);
  const [ticks, setTicks] = useState<boolean[]>([]);
  const [name, setName] = useState("");
  const [hazards, setHazards] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  if (error) return <p className="m-0 text-[13px] text-[#B42318]">{error}</p>;
  if (!data) return <p className="m-0 text-[13px] text-[#5A6478]">Loading…</p>;
  return (
    <div className="text-[13px]">
      <Msg text={msg} />
      <p className="m-0 text-[#5A6478]">Both are signed on site before work starts. Installation can&apos;t be marked started until they are.</p>
      {data.map((f) => (
        <div key={f.kind} className="mt-2 rounded-xl border border-[#EEF1F7] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong>{f.title}</strong>
            {f.signed ? <span className="text-[#166534]">Signed by {f.signed.by}, {day(f.signed.at)}</span>
              : <button type="button" className="rounded-lg border border-[#DCE2EE] px-3 py-1 font-semibold" onClick={() => { setOpen(f.kind); setTicks(f.questions.map(() => false)); setName(""); setHazards(""); }}>Sign on site</button>}
          </div>
          {open === f.kind && (
            <div className="mt-2">
              {f.questions.map((q, i) => (
                <label key={q} className="flex gap-2 py-0.5"><input type="checkbox" checked={!!ticks[i]} onChange={(e) => setTicks(ticks.map((t, j) => (j === i ? e.target.checked : t)))} />{q}</label>
              ))}
              <label className="mt-2 flex flex-col gap-1"><span className="font-semibold">Other hazards and how they&apos;re controlled</span><textarea className={input} value={hazards} maxLength={1000} onChange={(e) => setHazards(e.target.value)} /></label>
              <label className="mt-2 flex flex-col gap-1"><span className="font-semibold">Type your full name to sign</span><input className={input} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></label>
              <button type="button" className={`${primary} mt-2`} disabled={!ticks.every(Boolean) || name.trim().length < 2} onClick={async () => {
                try {
                  setData(await send(leadId, `site/${f.kind}`, "POST", { answers: ticks, hazards: hazards || null, typedName: name.trim() }));
                  setOpen(null);
                  setMsg("Signed.");
                } catch (e) { setMsg(e instanceof Error ? e.message : "That didn't save"); }
              }}>Sign</button>
              {!ticks.every(Boolean) && <span className="ml-2 text-[12px] text-[#5A6478]">If something can&apos;t be ticked, stop and make it safe first.</span>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

type Str = { label: string; vocV: number | null; expectedVocV: number | null; iscA: number | null; insulationMOhm: number | null; polarityOk: boolean | null };
const EMPTY = {
  inverterSerial: null as string | null, batterySerial: null as string | null, strings: [{ label: "String 1", vocV: null, expectedVocV: null, iscA: null, insulationMOhm: null, polarityOk: null }] as Str[],
  earthContinuityOhm: null as number | null, acIsolatorTested: null as boolean | null, dcIsolatorTested: null as boolean | null, rcdTested: null as boolean | null,
  exportLimitKw: null as number | null, networkExportLimitKw: null as number | null, as4777Region: null as string | null,
  batteryBackupTested: null as boolean | null, monitoringOnline: null as boolean | null, notes: null as string | null,
};

function CommTab({ leadId }: { leadId: string }) {
  const { data, error, setData, loaded } = useJob<Comm>(leadId, "commissioning");
  const [f, setF] = useState<typeof EMPTY | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (loaded && !f) setF({ ...EMPTY, ...(data?.data as Partial<typeof EMPTY> | undefined) }); }, [loaded, data, f]);
  if (error) return <p className="m-0 text-[13px] text-[#B42318]">{error}</p>;
  if (!f) return <p className="m-0 text-[13px] text-[#5A6478]">Loading…</p>;
  const n = (v: string) => (v === "" ? null : Number(v));
  const yes = (k: "acIsolatorTested" | "dcIsolatorTested" | "rcdTested" | "batteryBackupTested" | "monitoringOnline", label: string) => (
    <label className="flex items-center gap-2"><input type="checkbox" checked={f[k] === true} onChange={(e) => setF({ ...f, [k]: e.target.checked })} />{label}</label>
  );
  return (
    <div className="text-[13px]">
      <Msg text={msg} />
      {data && (
        <div className={`mb-2 rounded-xl p-3 ${data.complete ? "bg-[#DCFCE7]" : "bg-[#FFF8EB]"}`}>
          <strong>{data.complete ? "Complete" : "Not complete yet"}</strong> · saved by {data.recordedBy}, {day(data.updatedAt)}
          {data.findings.length > 0 && <ul className="m-0 mt-1 pl-5">{data.findings.map((x) => <li key={x.text} className={x.level === "fix" ? "text-[#B42318]" : "text-[#92400E]"}>{x.level === "fix" ? "Fix: " : "Check: "}{x.text}</li>)}</ul>}
        </div>
      )}
      <div className="grid gap-2 md:grid-cols-3">
        <label className="flex flex-col gap-1"><span className="font-semibold">Inverter serial</span><input className={input} value={f.inverterSerial ?? ""} onChange={(e) => setF({ ...f, inverterSerial: e.target.value || null })} /></label>
        <label className="flex flex-col gap-1"><span className="font-semibold">Battery serial (if any)</span><input className={input} value={f.batterySerial ?? ""} onChange={(e) => setF({ ...f, batterySerial: e.target.value || null })} /></label>
        <label className="flex flex-col gap-1"><span className="font-semibold">AS/NZS 4777.2 region</span>
          <select className={input} value={f.as4777Region ?? ""} onChange={(e) => setF({ ...f, as4777Region: e.target.value || null })}><option value="">Choose…</option>{["A", "B", "C", "NZ"].map((r) => <option key={r} value={r}>{`Australia ${r}`.replace("Australia NZ", "New Zealand")}</option>)}</select></label>
      </div>
      <table className="mt-3 w-full border-collapse">
        <thead><tr className="text-left text-[12px] text-[#5A6478]"><th>String</th><th>Voc (V)</th><th>Expected Voc</th><th>Isc (A)</th><th>Insulation (MΩ)</th><th>Polarity OK</th></tr></thead>
        <tbody>
          {f.strings.map((s, i) => {
            const set = (p: Partial<Str>) => setF({ ...f, strings: f.strings.map((x, j) => (j === i ? { ...x, ...p } : x)) });
            return (
              <tr key={i} className="border-t border-[#EEF1F7]">
                <td className="py-1"><input className={`${input} w-24`} value={s.label} onChange={(e) => set({ label: e.target.value })} aria-label="String name" /></td>
                {(["vocV", "expectedVocV", "iscA", "insulationMOhm"] as const).map((k) => (
                  <td key={k}><input type="number" step="any" className={`${input} w-24`} value={s[k] ?? ""} aria-label={`${s.label} ${k}`} onChange={(e) => set({ [k]: n(e.target.value) } as Partial<Str>)} /></td>
                ))}
                <td><input type="checkbox" checked={s.polarityOk === true} aria-label={`${s.label} polarity OK`} onChange={(e) => set({ polarityOk: e.target.checked })} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {f.strings.length < 12 && <button type="button" className="mt-1 font-semibold text-[#1E3A8A]" onClick={() => setF({ ...f, strings: [...f.strings, { label: `String ${f.strings.length + 1}`, vocV: null, expectedVocV: null, iscA: null, insulationMOhm: null, polarityOk: null }] })}>+ Add a string</button>}
      <div className="mt-3 grid gap-2 md:grid-cols-3">
        <label className="flex flex-col gap-1"><span className="font-semibold">Earth continuity (Ω)</span><input type="number" step="any" className={input} value={f.earthContinuityOhm ?? ""} onChange={(e) => setF({ ...f, earthContinuityOhm: n(e.target.value) })} /></label>
        <label className="flex flex-col gap-1"><span className="font-semibold">Export limit set (kW)</span><input type="number" step="any" className={input} value={f.exportLimitKw ?? ""} onChange={(e) => setF({ ...f, exportLimitKw: n(e.target.value) })} /></label>
        <label className="flex flex-col gap-1"><span className="font-semibold">Network&apos;s export limit (kW)</span><input type="number" step="any" className={input} value={f.networkExportLimitKw ?? ""} onChange={(e) => setF({ ...f, networkExportLimitKw: n(e.target.value) })} /></label>
      </div>
      <div className="mt-2 grid gap-1 md:grid-cols-3">
        {yes("acIsolatorTested", "AC isolator tested")}{yes("dcIsolatorTested", "DC isolator tested")}{yes("rcdTested", "RCD tested")}
        {yes("batteryBackupTested", "Battery backup tested")}{yes("monitoringOnline", "Monitoring online")}
      </div>
      <label className="mt-2 flex flex-col gap-1"><span className="font-semibold">Notes</span><textarea className={input} value={f.notes ?? ""} maxLength={1000} onChange={(e) => setF({ ...f, notes: e.target.value || null })} /></label>
      <button type="button" className={`${primary} mt-2`} disabled={busy} onClick={async () => {
        setBusy(true);
        try { setData(await send(leadId, "commissioning", "PUT", f)); setMsg("Saved and checked."); } catch (e) { setMsg(e instanceof Error ? e.message : "That didn't save"); } finally { setBusy(false); }
      }}>Save and check</button>
    </div>
  );
}

function PackTab({ leadId }: { leadId: string }) {
  const { data, error, setData } = useJob<Pack>(leadId, "handover");
  const [m, setM] = useState<{ monitoringProvider: string; monitoringUrl: string; monitoringUsername: string; notes: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { if (data && !m) setM({ monitoringProvider: data.monitoring?.provider ?? "", monitoringUrl: data.monitoring?.url ?? "", monitoringUsername: data.monitoring?.username ?? "", notes: data.notes ?? "" }); }, [data, m]);
  if (error) return <p className="m-0 text-[13px] text-[#B42318]">{error}</p>;
  if (!data || !m) return <p className="m-0 text-[13px] text-[#5A6478]">Loading…</p>;
  return (
    <div className="text-[13px]">
      <Msg text={msg} />
      <p className="m-0 text-[#5A6478]">Built from this job: the documents you uploaded, the commissioning record and the system. Share it and the customer sees it in their portal.</p>
      {data.missing.length > 0 && <p className="m-0 mt-2 rounded-xl bg-[#FFF8EB] p-2"><strong>Still missing:</strong> {data.missing.join(", ")}. Upload them on this job (file names with &quot;manual&quot;, &quot;warranty&quot; or &quot;SLD&quot; are sorted automatically).</p>}
      <div className="mt-2 grid gap-3 md:grid-cols-2">
        <div>
          <h3 className="m-0 text-[14px] font-bold">System</h3>
          <p className="m-0">{data.system.systemKw ? `${data.system.systemKw} kW solar` : ""}{data.system.batteryKwh ? ` · ${data.system.batteryKwh} kWh battery` : ""}</p>
          <ul className="m-0 pl-5">{data.system.equipment.map((e) => <li key={e.name}>{e.qty} × {e.name}</li>)}</ul>
          {data.system.inverterSerial && <p className="m-0">Inverter serial {data.system.inverterSerial}</p>}
          {data.sections.map((s) => (
            <div key={s.title} className="mt-2"><strong>{s.title}</strong><ul className="m-0 pl-5">{s.files.map((f) => <li key={f.url}><a href={f.url} target="_blank" rel="noopener">{f.name}</a></li>)}</ul></div>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="m-0 text-[14px] font-bold">Monitoring login</h3>
          <input className={input} placeholder="Provider, e.g. SolarEdge" value={m.monitoringProvider} onChange={(e) => setM({ ...m, monitoringProvider: e.target.value })} aria-label="Monitoring provider" />
          <input className={input} placeholder="https://…" value={m.monitoringUrl} onChange={(e) => setM({ ...m, monitoringUrl: e.target.value })} aria-label="Monitoring link" />
          <input className={input} placeholder="Customer's username or email" value={m.monitoringUsername} onChange={(e) => setM({ ...m, monitoringUsername: e.target.value })} aria-label="Monitoring username" />
          <span className="text-[12px] text-[#5A6478]">Never put a password here: the customer sets their own.</span>
          <textarea className={input} placeholder="Notes for the customer" value={m.notes} maxLength={2000} onChange={(e) => setM({ ...m, notes: e.target.value })} aria-label="Notes for the customer" />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="rounded-lg border border-[#DCE2EE] px-3 py-1.5 font-semibold" onClick={async () => {
              try { setData(await send(leadId, "handover", "PUT", { ...m, monitoringUrl: m.monitoringUrl || null })); setMsg("Saved."); } catch (e) { setMsg(e instanceof Error ? e.message : "That didn't save"); }
            }}>Save</button>
            <button type="button" className={primary} onClick={async () => {
              if (!window.confirm("Share the handover pack with the customer? They get an email and see it in their portal.")) return;
              try { setData(await send(leadId, "handover/share", "POST", {})); setMsg("Shared with the customer."); } catch (e) { setMsg(e instanceof Error ? e.message : "That didn't go through"); }
            }}>{data.sharedAt ? "Share again" : "Share with the customer"}</button>
          </div>
          {data.sharedAt && <span className="text-[#166534]">Shared {day(data.sharedAt)}</span>}
        </div>
      </div>
    </div>
  );
}
