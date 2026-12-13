"use client";

import { useEffect, useState } from "react";

type Pack = {
  leadId: string; address: string | null; installer: string | null;
  system: { systemKw: number | null; batteryKwh: number | null; equipment: { name: string; qty: number }[]; inverterSerial: string | null; batterySerial: string | null };
  sections: { title: string; files: { name: string; url: string }[] }[];
  monitoring: { provider: string | null; url: string; username: string | null } | null; notes: string | null; sharedAt: string | null;
};

/** My Project › Your handover pack: everything about the installed system in one place. */
export function CustomerHandover() {
  const [packs, setPacks] = useState<Pack[] | null>(null);
  useEffect(() => {
    fetch("/api/customers/handovers", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((b) => setPacks(Array.isArray(b?.data) ? b.data : [])).catch(() => setPacks([]));
  }, []);
  if (!packs?.length) return null;
  return (
    <>
      {packs.map((p) => (
        <section key={p.leadId} aria-label="Your handover pack" className="rounded-2xl border border-[#DCE2EE] bg-white p-5 text-[#0B1324]">
          <h2 className="m-0 text-[18px] font-bold">Your handover pack</h2>
          <p className="m-0 mt-1 text-[13px] text-[#5A6478]">{p.address}{p.installer ? ` · installed by ${p.installer}` : ""}</p>
          <div className="mt-3 grid gap-4 text-[14px] md:grid-cols-2">
            <div>
              <h3 className="m-0 text-[15px] font-bold">Your system</h3>
              <p className="m-0">{p.system.systemKw ? `${p.system.systemKw} kW solar` : ""}{p.system.batteryKwh ? ` · ${p.system.batteryKwh} kWh battery` : ""}</p>
              <ul className="m-0 pl-5">{p.system.equipment.map((e) => <li key={e.name}>{e.qty} × {e.name}</li>)}</ul>
              {p.system.inverterSerial && <p className="m-0 text-[13px]">Inverter serial {p.system.inverterSerial}</p>}
              {p.system.batterySerial && <p className="m-0 text-[13px]">Battery serial {p.system.batterySerial}</p>}
              {p.monitoring && (
                <div className="mt-3"><h3 className="m-0 text-[15px] font-bold">Monitoring</h3>
                  <p className="m-0"><a href={p.monitoring.url} target="_blank" rel="noopener noreferrer">{p.monitoring.provider || "Open your monitoring"}</a>{p.monitoring.username ? ` · sign in as ${p.monitoring.username}` : ""}</p></div>
              )}
              {p.notes && <p className="m-0 mt-3 whitespace-pre-line">{p.notes}</p>}
            </div>
            <div>
              {p.sections.map((s) => (
                <div key={s.title} className="mb-3"><h3 className="m-0 text-[15px] font-bold">{s.title}</h3>
                  <ul className="m-0 pl-5">{s.files.map((f) => <li key={f.url}><a href={f.url} target="_blank" rel="noopener">{f.name}</a></li>)}</ul></div>
              ))}
            </div>
          </div>
        </section>
      ))}
    </>
  );
}
