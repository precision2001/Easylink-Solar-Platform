"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { JobPaperwork } from "@/components/installer/job-paperwork/JobPaperwork";
import { uploadInstallerCustomerDocument } from "@/lib/installers/customer-documents";
import { SLOT_TO_DOC } from "@/lib/installers/site-documents";
import { State } from "./Shell";
import { useLive } from "./useLive";

/**
 * Crew pages for phones (go-live P3-15): the installs in progress, and for each
 * one the work on site in order: safety sign-off, photos, serial numbers,
 * commissioning and handover. Everything saves to the same job record the
 * portal uses, so the office sees it straight away.
 */

type Job = {
  leadId: string; customer: string; address: string | null; customerId: string | null; step: string;
  signed: Record<string, boolean>; photos: number; panelSerials: number; panelCount: number | null; commissioningComplete: boolean;
};
type SiteForm = { kind: "swms" | "risk"; title: string; questions: string[]; signed: { by: string; at: string } | null };
type Commissioning = Record<string, unknown> & { panelSerials?: string[]; inverterSerial?: string | null; batterySerial?: string | null };

const STEP: Record<string, string> = {
  EQUIPMENT_ORDERED: "Equipment ordered",
  INSTALLATION_SCHEDULED: "Install booked",
  INSTALLATION_STARTED: "Install under way",
  INSTALLATION_COMPLETED: "Install finished",
};
/** The photos every install needs (Documents sheet: pre-install and install photos). */
const PHOTOS: { slot: string; label: string }[] = [
  { slot: "site_before", label: "Before work: roof and switchboard" },
  { slot: "array", label: "Panel array, every roof face" },
  { slot: "roof_fixings", label: "Rails, fixings and roof penetrations" },
  { slot: "inverter", label: "Inverter, installed" },
  { slot: "isolator", label: "AC and DC isolators" },
  { slot: "switchboard", label: "Switchboard after work, with labels" },
  { slot: "meter", label: "Meter" },
  { slot: "serial_plate", label: "Inverter and battery serial plates" },
  { slot: "battery", label: "Battery, installed (if any)" },
  { slot: "signage", label: "Warning signs and labels" },
];
const BLANK_COMMISSIONING: Commissioning = {
  inverterSerial: null, batterySerial: null, panelSerials: [], strings: [], earthContinuityOhm: null, acIsolatorTested: null, dcIsolatorTested: null,
  rcdTested: null, exportLimitKw: null, networkExportLimitKw: null, as4777Region: null, batteryBackupTested: null, monitoringOnline: null, notes: null,
};
const API = (leadId: string, part: string) => `/api/installers/job-paperwork/jobs/${encodeURIComponent(leadId)}/${part}`;
const big = "min-h-[44px] rounded-xl px-4 py-2.5 text-[15px] font-semibold disabled:opacity-50";

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { cache: "no-store", ...init, headers: init?.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : undefined });
  const b = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(b?.message || "That didn't save. Check your signal and try again.");
  return b.data as T;
}

function Tick({ done }: { done: boolean }) {
  return <span aria-hidden className={`inline-flex size-6 items-center justify-center rounded-full text-[13px] font-bold ${done ? "bg-[#16A34A] text-white" : "border-2 border-[#CBD5E1] text-transparent"}`}>✓</span>;
}

function Step({ n, title, done, open, onToggle, children }: { n: number; title: string; done: boolean; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#DCE2EE] bg-white">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
        <Tick done={done} />
        <span className="grow text-[16px] font-bold">{n}. {title}</span>
        <span aria-hidden className="text-[#5A6478]">{open ? "▲" : "▼"}</span>
      </button>
      {open && <div className="border-t border-[#EEF1F7] px-4 py-4">{children}</div>}
    </section>
  );
}

/* ---------------------------------------------------------------- safety */

function Safety({ leadId, onChange }: { leadId: string; onChange: () => void }) {
  const [forms, setForms] = useState<SiteForm[] | null>(null);
  const [ticks, setTicks] = useState<Record<string, boolean[]>>({});
  const [names, setNames] = useState<Record<string, string>>({});
  const [hazards, setHazards] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { call<SiteForm[]>(API(leadId, "site")).then(setForms, (e) => setErr(e.message)); }, [leadId]);

  async function sign(f: SiteForm) {
    setBusy(f.kind);
    setErr(null);
    try {
      setForms(await call<SiteForm[]>(API(leadId, `site/${f.kind}`), { method: "POST", body: JSON.stringify({ answers: ticks[f.kind] ?? [], hazards: hazards[f.kind] || null, typedName: (names[f.kind] ?? "").trim() }) }));
      onChange();
    } catch (e) { setErr(e instanceof Error ? e.message : "That didn't save"); } finally { setBusy(null); }
  }

  if (!forms) return <State error={err} loading={!err} />;
  return (
    <div className="grid gap-4">
      <p className="m-0 text-[14px] text-[#39445A]">Sign both before any work starts. If an item can&apos;t be ticked, stop and make it safe first.</p>
      {forms.map((f) => (
        <div key={f.kind} className="rounded-xl bg-[#F7F9FC] p-3">
          <div className="text-[15px] font-bold">{f.title}</div>
          {f.signed ? (
            <p className="m-0 mt-1 text-[14px] text-[#166534]">Signed by {f.signed.by}, {new Date(f.signed.at).toLocaleString("en-AU", { timeZone: "Australia/Sydney", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</p>
          ) : (
            <>
              <ul className="m-0 mt-2 grid list-none gap-1 p-0">
                {f.questions.map((q, i) => (
                  <li key={i}>
                    <label className="flex min-h-[44px] items-center gap-3 text-[14.5px]">
                      <input type="checkbox" className="size-6 shrink-0" checked={!!ticks[f.kind]?.[i]} onChange={(e) => { const a = [...(ticks[f.kind] ?? Array(f.questions.length).fill(false))]; a[i] = e.target.checked; setTicks({ ...ticks, [f.kind]: a }); }} />
                      {q}
                    </label>
                  </li>
                ))}
              </ul>
              <label className="mt-2 grid gap-1 text-[14px]">Hazards on this site (optional)
                <textarea rows={2} className="rounded-lg border border-[#DCE2EE] bg-white p-2 text-[15px]" value={hazards[f.kind] ?? ""} onChange={(e) => setHazards({ ...hazards, [f.kind]: e.target.value })} />
              </label>
              <label className="mt-2 grid gap-1 text-[14px]">Your full name, to sign
                <input className="min-h-[44px] rounded-lg border border-[#DCE2EE] bg-white px-3 text-[15px]" autoComplete="name" value={names[f.kind] ?? ""} onChange={(e) => setNames({ ...names, [f.kind]: e.target.value })} />
              </label>
              <button type="button" className={`${big} mt-3 w-full bg-[#1E3A8A] text-white`} disabled={busy === f.kind || (names[f.kind] ?? "").trim().length < 2 || !(ticks[f.kind] ?? []).filter(Boolean).length || (ticks[f.kind] ?? []).filter(Boolean).length < f.questions.length} onClick={() => sign(f)}>
                Sign {f.kind === "swms" ? "SWMS" : "risk assessment"}
              </button>
            </>
          )}
        </div>
      ))}
      {err && <p role="alert" className="m-0 text-[14px] text-[#B42318]">{err}</p>}
    </div>
  );
}

/* ---------------------------------------------------------------- photos */

function Photos({ job, onChange }: { job: Job; onChange: () => void }) {
  const [done, setDone] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function upload(slot: string, files: FileList | null) {
    if (!files?.length || !job.customerId) return;
    setBusy(slot);
    setErr(null);
    try {
      for (const file of Array.from(files)) {
        await uploadInstallerCustomerDocument(job.customerId, file, { leadId: job.leadId, type: SLOT_TO_DOC[slot], slot });
        setDone((d) => ({ ...d, [slot]: (d[slot] ?? 0) + 1 }));
      }
      onChange();
    } catch (e) { setErr(e instanceof Error ? e.message : "Upload failed"); } finally { setBusy(null); }
  }

  if (!job.customerId) return <p className="m-0 text-[14px] text-[#B42318]">This job has no customer account yet, so photos can&apos;t be filed. Ask the office to link the customer.</p>;
  return (
    <div className="grid gap-2">
      <p className="m-0 text-[14px] text-[#39445A]">{job.photos} photo{job.photos === 1 ? "" : "s"} on this job so far. The AI checks each one against the design.</p>
      {PHOTOS.map((p) => (
        <label key={p.slot} className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-xl border px-3 ${done[p.slot] ? "border-[#BBF7D0] bg-[#F0FDF4]" : "border-[#DCE2EE] bg-white"}`}>
          <Tick done={!!done[p.slot]} />
          <span className="grow text-[14.5px]">{p.label}{done[p.slot] ? ` · ${done[p.slot]} added` : ""}</span>
          <span className="rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-[14px] font-semibold text-white">{busy === p.slot ? "Uploading…" : "Take photo"}</span>
          <input type="file" accept="image/*" capture="environment" multiple className="sr-only" disabled={!!busy} onChange={(e) => { void upload(p.slot, e.target.files); e.target.value = ""; }} />
        </label>
      ))}
      {err && <p role="alert" className="m-0 text-[14px] text-[#B42318]">{err}</p>}
    </div>
  );
}

/* ---------------------------------------------------------------- serials */

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

function Scanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    const last = { code: "", at: 0 };
    const Ctor = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    if (!Ctor) { setErr("This phone's browser can't scan barcodes. Type the serials instead."); return; }
    const detector = new Ctor({ formats: ["code_128", "code_39", "qr_code", "data_matrix", "ean_13"] });
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: "environment" } }).then((s) => {
      stream = s;
      if (video.current) { video.current.srcObject = s; void video.current.play(); }
      timer = setInterval(async () => {
        if (!video.current || video.current.readyState < 2) return;
        const found = await detector.detect(video.current).catch(() => []);
        const code = found[0]?.rawValue?.trim();
        if (code && (code !== last.code || Date.now() - last.at > 3000)) {
          last.code = code;
          last.at = Date.now();
          onCode(code);
          navigator.vibrate?.(80);
        }
      }, 350);
    }, () => setErr("The camera couldn't be opened. Allow camera access, or type the serials."));
    return () => { if (timer) clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, [onCode]);
  return (
    <div className="grid gap-2">
      {err ? <p className="m-0 text-[14px] text-[#B42318]">{err}</p> : <video ref={video} muted playsInline className="aspect-[4/3] w-full rounded-xl bg-black object-cover" />}
      <button type="button" className={`${big} border border-[#DCE2EE] bg-white`} onClick={onClose}>Stop scanning</button>
    </div>
  );
}

function Serials({ job, onChange }: { job: Job; onChange: () => void }) {
  const [rec, setRec] = useState<Commissioning | null>(null);
  const [typed, setTyped] = useState("");
  const [target, setTarget] = useState<"panel" | "inverter" | "battery" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  useEffect(() => {
    call<{ data: Commissioning } | null>(API(job.leadId, "commissioning")).then((r) => setRec({ ...BLANK_COMMISSIONING, ...(r?.data ?? {}) }), (e) => setErr(e.message));
  }, [job.leadId]);

  const save = useCallback(async (next: Commissioning) => {
    setErr(null);
    try {
      const r = await call<{ data: Commissioning; findings: { level: string; text: string }[] }>(API(job.leadId, "commissioning"), { method: "PUT", body: JSON.stringify(next) });
      setRec({ ...BLANK_COMMISSIONING, ...r.data });
      const serialIssue = r.findings.find((f) => /serial/i.test(f.text));
      setSaved(serialIssue ? serialIssue.text : "Saved");
      onChange();
    } catch (e) { setErr(e instanceof Error ? e.message : "That didn't save"); }
  }, [job.leadId, onChange]);

  const add = useCallback((raw: string) => {
    const code = raw.trim().toUpperCase().replace(/\s+/g, "");
    if (code.length < 4 || !rec) return;
    if (target === "inverter") { void save({ ...rec, inverterSerial: code }); setTarget(null); return; }
    if (target === "battery") { void save({ ...rec, batterySerial: code }); setTarget(null); return; }
    const list = rec.panelSerials ?? [];
    if (list.includes(code)) { setSaved(`${code} is already on the list`); return; }
    void save({ ...rec, panelSerials: [...list, code] });
  }, [rec, target, save]);

  if (!rec) return <State error={err} loading={!err} />;
  const panels = rec.panelSerials ?? [];
  return (
    <div className="grid gap-3">
      <div className="grid gap-1 text-[14.5px]">
        <div>Inverter: <strong>{rec.inverterSerial || "not recorded"}</strong> <button type="button" className="ml-2 underline" onClick={() => setTarget("inverter")}>Scan</button></div>
        <div>Battery: <strong>{rec.batterySerial || "none / not recorded"}</strong> <button type="button" className="ml-2 underline" onClick={() => setTarget("battery")}>Scan</button></div>
        <div>Panels: <strong>{panels.length}{job.panelCount ? ` of ${job.panelCount}` : ""}</strong></div>
      </div>
      {target ? (
        <>
          <p className="m-0 text-[14px] font-semibold">Scanning the {target} serial…</p>
          <Scanner onCode={add} onClose={() => setTarget(null)} />
        </>
      ) : (
        <button type="button" className={`${big} bg-[#1E3A8A] text-white`} onClick={() => setTarget("panel")}>Scan panel serials</button>
      )}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(typed); setTyped(""); }}>
        <label className="sr-only" htmlFor={`serial-${job.leadId}`}>Type a serial number</label>
        <input id={`serial-${job.leadId}`} className="min-h-[44px] grow rounded-lg border border-[#DCE2EE] px-3 text-[15px] uppercase" placeholder={target ? `Type the ${target} serial` : "Or type a panel serial"} value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" autoComplete="off" spellCheck={false} />
        <button type="submit" className={`${big} border border-[#DCE2EE] bg-white`} disabled={typed.trim().length < 4}>Add</button>
      </form>
      {saved && <p role="status" className="m-0 text-[14px] text-[#1E3A8A]">{saved}</p>}
      {err && <p role="alert" className="m-0 text-[14px] text-[#B42318]">{err}</p>}
      {panels.length > 0 && (
        <ul className="m-0 grid list-none gap-1 p-0 font-mono text-[13.5px]">
          {panels.map((s) => (
            <li key={s} className="flex items-center justify-between rounded-lg bg-[#F7F9FC] px-3 py-2">
              {s}
              <button type="button" className="text-[13px] text-[#B42318] underline" onClick={() => save({ ...rec, panelSerials: panels.filter((x) => x !== s) })}>Remove</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- page */

function JobOnSite({ job, back, reload }: { job: Job; back: () => void; reload: () => void }) {
  const [open, setOpen] = useState<number>(1);
  const safe = !!job.signed.swms && !!job.signed.risk;
  const serialsDone = job.panelCount ? job.panelSerials >= job.panelCount : job.panelSerials > 0;
  return (
    <div className="grid gap-3">
      <button type="button" onClick={back} className="w-fit text-[14.5px] font-semibold text-[#1E3A8A]">← All installs</button>
      <div>
        <h2 className="m-0 text-[22px] font-bold">{job.customer}</h2>
        {job.address && <a className="text-[14.5px]" href={`https://maps.google.com/?q=${encodeURIComponent(job.address)}`} target="_blank" rel="noopener">{job.address}</a>}
        <div className="mt-1 text-[13.5px] text-[#5A6478]">{STEP[job.step] ?? job.step}</div>
      </div>
      <Step n={1} title="Safety sign-off" done={safe} open={open === 1} onToggle={() => setOpen(open === 1 ? 0 : 1)}><Safety leadId={job.leadId} onChange={reload} /></Step>
      <Step n={2} title="Photos" done={job.photos >= PHOTOS.length - 1} open={open === 2} onToggle={() => setOpen(open === 2 ? 0 : 2)}><Photos job={job} onChange={reload} /></Step>
      <Step n={3} title="Serial numbers" done={serialsDone} open={open === 3} onToggle={() => setOpen(open === 3 ? 0 : 3)}><Serials job={job} onChange={reload} /></Step>
      <Step n={4} title="Commissioning and handover" done={job.commissioningComplete} open={open === 4} onToggle={() => setOpen(open === 4 ? 0 : 4)}><JobPaperwork leadId={job.leadId} /></Step>
      <Link href={`/installers/dashboard/customers/record/${encodeURIComponent(job.leadId)}`} className="text-center text-[14.5px] font-semibold">Open the full customer record</Link>
    </div>
  );
}

export function OnSite() {
  const { data, error, reload } = useLive<Job[]>("/api/installers/job-paperwork/crew/jobs");
  const [current, setCurrent] = useState<string | null>(null);
  useEffect(() => { setCurrent(new URLSearchParams(window.location.search).get("job")); }, []);
  const pick = (id: string | null) => {
    setCurrent(id);
    const u = new URL(window.location.href);
    if (id) u.searchParams.set("job", id); else u.searchParams.delete("job");
    window.history.replaceState(null, "", u.toString());
    window.scrollTo({ top: 0 });
  };
  const job = data?.find((j) => j.leadId === current);
  return (
    <div className="min-h-screen bg-[#F4F6FA] px-3 py-4 pb-16 text-[#0B1324] sm:px-6">
      <div className="mx-auto grid max-w-[640px] gap-3">
        {job ? <JobOnSite job={job} back={() => pick(null)} reload={reload} /> : (
          <>
            <div>
              <div className="text-[12px] font-extrabold uppercase tracking-[.14em] text-[#5A6478]">Crew</div>
              <h1 className="m-0 mt-1 text-[26px] font-bold">On site</h1>
              <p className="m-0 mt-1 text-[14.5px] text-[#39445A]">Installs in progress. Tap one to sign the safety forms, take the photos, scan serials and record commissioning.</p>
            </div>
            <State error={error} loading={!data && !error} empty={!!data && data.length === 0} emptyText="No installs in progress. Jobs show here from Equipment ordered until the install is finished." />
            {(data ?? []).map((j) => {
              const parts = [
                j.signed.swms && j.signed.risk ? "Safety signed" : "Safety not signed",
                `${j.photos} photo${j.photos === 1 ? "" : "s"}`,
                `${j.panelSerials}${j.panelCount ? `/${j.panelCount}` : ""} serials`,
                j.commissioningComplete ? "Commissioned" : "Not commissioned",
              ];
              return (
                <button key={j.leadId} type="button" onClick={() => pick(j.leadId)} className="grid min-h-[72px] gap-0.5 rounded-2xl border border-[#DCE2EE] bg-white px-4 py-3 text-left">
                  <span className="text-[16.5px] font-bold">{j.customer}</span>
                  {j.address && <span className="text-[14px] text-[#39445A]">{j.address}</span>}
                  <span className="text-[13px] text-[#5A6478]">{STEP[j.step] ?? j.step} · {parts.join(" · ")}</span>
                </button>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
