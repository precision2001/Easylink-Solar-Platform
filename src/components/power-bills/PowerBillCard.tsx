"use client";

import { useEffect, useRef, useState } from "react";
import { openFileViewer } from "@/lib/files/viewer";
import { EnergyProfilePanel } from "@/components/power-bills/EnergyProfilePanel";
import type { QuotedSystem } from "@/lib/power-bills/energyProfile";
import {
  EMPTY_FIGURES, FIELDS, loadBill, nmiLooksValid, readBill, resolveBill, saveBill, uploadBill,
  type BillField, type BillFigures, type BillPortal, type PowerBill,
} from "@/lib/power-bills/client";

/**
 * The power bill card (C02, C68 to C70): the same two buttons in every portal,
 * "Easylink AI reads it" and "Upload manually", saving to the job's customer record.
 */
type Step = "idle" | "uploading" | "reading" | "review" | "manual" | "saving";

const STATUS: Record<PowerBill["status"], { label: string; cls: string }> = {
  added: { label: "Bill added", cls: "bg-[#EEF1F7] text-[#334155]" },
  read: { label: "Read by AI", cls: "bg-[#FFF4D6] text-[#6B4300]" },
  checked: { label: "Checked · needs a look", cls: "bg-[#FFE3EA] text-[#A1002F]" },
  saved: { label: "Saved to customer", cls: "bg-[#E3F6EC] text-[#0A6B3D]" },
};
const TRACK = ["Bill added", "Read by AI", "Checked", "Saved to customer"];

const fmt = (k: BillField, v: BillFigures[BillField]) => {
  if (v === null || v === "") return "—";
  const f = FIELDS.find((x) => x.key === k);
  if (!f?.unit) return String(v);
  return f.unit === "$" ? `$${v}` : `${v} ${f.unit}`;
};

export function BillFieldsForm({ figures, onChange, unclear = [] }: { figures: BillFigures; onChange: (f: BillFigures) => void; unclear?: BillField[] }) {
  const set = (k: BillField, raw: string) => {
    const numeric = k !== "nmi" && k !== "retailer";
    const v = raw.trim() === "" ? null : numeric ? (Number.isFinite(Number(raw)) ? Number(raw) : null) : raw;
    onChange({ ...figures, [k]: v } as BillFigures);
  };
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {FIELDS.map((f) => {
        const flagged = unclear.includes(f.key);
        const v = figures[f.key];
        const badNmi = f.key === "nmi" && !!v && !nmiLooksValid(String(v));
        return (
          <label key={f.key} className={`flex flex-col gap-1 rounded-[10px] p-2.5 text-[13px] font-semibold ${flagged ? "bg-[#FFF6E2] text-[#8A5600]" : "text-[#334155]"}`}>
            <span>{f.label}{f.unit ? ` (${f.unit})` : ""}{f.optional ? " · optional" : ""}{flagged ? " · please check" : ""}</span>
            <input
              value={v === null ? "" : String(v)}
              onChange={(e) => set(f.key, e.target.value)}
              inputMode={f.key === "nmi" || f.key === "retailer" ? "text" : "decimal"}
              placeholder={flagged ? "Type it from your bill" : f.hint ?? ""}
              className="min-h-[44px] rounded-[10px] border border-[#C9D2E6] bg-white px-3 text-[16px] font-normal text-[#0F172A] outline-none focus:border-[#1F4FD8]"
            />
            {badNmi && <span className="text-[12px] font-normal text-[#A1002F]">This NMI doesn&apos;t pass the standard check. Check it against the bill.</span>}
          </label>
        );
      })}
    </div>
  );
}

export function PowerBillCard({ portal, leadId, title }: { portal: BillPortal; leadId?: string | null; title?: string }) {
  const [state, setState] = useState<{ leadId: string | null; readingOn: boolean; bill: PowerBill | null; system?: QuotedSystem | null } | null>(null);
  const [step, setStep] = useState<Step>("idle");
  const [mode, setMode] = useState<"ai" | "manual">("ai");
  const [file, setFile] = useState<{ url: string; fileName: string } | null>(null);
  const [figures, setFigures] = useState<BillFigures>(EMPTY_FIGURES);
  const [unclear, setUnclear] = useState<BillField[]>([]);
  const [error, setError] = useState<string | null>(null);
  const pick = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let live = true;
    loadBill(portal, leadId)
      .then((s) => live && setState(s))
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : "Couldn't load the power bill"));
    return () => {
      live = false;
    };
  }, [portal, leadId]);

  const heading = title ?? (portal === "customer" ? "Your power bill" : "Customer's power bill");
  const jobId = state?.leadId ?? leadId ?? null;
  if (portal === "customer" && state && !state.leadId) return null; // no job yet

  const start = (m: "ai" | "manual") => {
    setMode(m);
    setError(null);
    setFigures(EMPTY_FIGURES);
    setUnclear([]);
    setFile(null);
    if (m === "ai") pick.current?.click();
    else setStep("manual");
  };

  const onFile = async (f: File | null) => {
    if (!f) return;
    setError(null);
    try {
      setStep("uploading");
      const up = await uploadBill(f);
      setFile({ url: up.url, fileName: up.fileName });
      if (mode === "manual") {
        setStep("manual");
        return;
      }
      setStep("reading");
      const r = await readBill(up.url);
      setFigures(r.figures);
      setUnclear([...new Set([...r.unclear, ...r.missing])]);
      setStep("review");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read the bill");
      setStep(mode === "manual" ? "manual" : file ? "manual" : "idle");
      if (mode === "ai") setMode("manual");
    }
  };

  const save = async () => {
    if (!jobId) return;
    setError(null);
    setStep("saving");
    try {
      const r = await saveBill(portal, jobId, { method: mode, figures, fileUrl: file?.url ?? null, fileName: file?.fileName ?? null });
      setState((s) => (s ? { ...s, bill: r.bill } : s));
      setStep("idle");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save the bill");
      setStep(mode === "ai" ? "review" : "manual");
    }
  };

  const settle = async (keep: "bill" | "typed") => {
    if (!state?.bill || portal === "customer") return;
    try {
      const b = await resolveBill(portal, state.bill.id, keep);
      setState((s) => (s ? { ...s, bill: b } : s));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't update the bill");
    }
  };

  const bill = state?.bill ?? null;
  const busy = step === "uploading" || step === "reading" || step === "saving";
  // Each step is green only when it really happened: a typed bill no AI read never shows "Read by AI",
  // and "Saved to customer" needs figures on the bill.
  const readByAi = !!bill && (bill.readByAi ?? bill.method === "ai");
  const hasFigures = !!bill && FIELDS.some((f) => bill.figures[f.key] !== null);
  const done = [
    !!bill,
    readByAi,
    readByAi && (bill?.status === "saved" || bill?.status === "checked" || !!bill?.resolvedAt),
    bill?.status === "saved" && hasFigures,
  ];
  const typedSomething = FIELDS.some((f) => figures[f.key] !== null && figures[f.key] !== "");
  const btnDark = "min-h-[44px] rounded-[10px] border-0 bg-[#0B1F4B] px-4 text-[14px] font-semibold text-white disabled:opacity-50";
  const btnLight = "min-h-[44px] rounded-[10px] border border-[#C9D2E6] bg-white px-4 text-[14px] font-semibold text-[#0B1F4B] disabled:opacity-50";

  return (
    <section aria-label={heading} className="flex flex-col gap-3 rounded-[14px] border border-[#E3E8EF] bg-white p-5 text-[#0F172A]">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="m-0 flex-1 font-source-sans text-[19px] font-bold">{heading}</h2>
        {bill?.fileUrl && (
          <button type="button" className="border-0 bg-transparent p-0 text-[13px] font-semibold text-[#1F4FD8] underline" onClick={() => openFileViewer({ url: bill.fileUrl!, name: bill.fileName, mimeType: bill.mimeType })}>
            Open bill
          </button>
        )}
        {bill ? (
          <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-bold ${STATUS[bill.status].cls}`}>{bill.mismatches.length && !bill.resolvedAt ? `${bill.mismatches.length} mismatch${bill.mismatches.length === 1 ? "" : "es"}` : STATUS[bill.status].label}</span>
        ) : state ? (
          <span className="rounded-full bg-[#FFF1D6] px-2.5 py-0.5 text-[12px] font-bold text-[#8A5600]">Needed</span>
        ) : null}
      </div>
      <input ref={pick} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0] ?? null); e.target.value = ""; }} />

      {!state && !error && <p className="m-0 text-[14px] text-[#5B6B80]">Loading…</p>}

      {step === "idle" && state && (
        <>
          {bill ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[13.5px] sm:grid-cols-4">
              {FIELDS.filter((f) => bill.figures[f.key] !== null).map((f) => (
                <div key={f.key} className="flex flex-col">
                  <span className="text-[12px] text-[#5B6B80]">{f.label}</span>
                  <span className="font-semibold">{fmt(f.key, bill.figures[f.key])}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="m-0 text-[14px] text-[#5B6B80]">
              {portal === "customer" ? "We use it to size your system and to arrange your new meter after install." : "Needed for sizing and for the meter change request (NMI and retailer)."}
            </p>
          )}
          {bill && <EnergyProfilePanel bill={bill.figures} system={state.system} forCustomer={portal === "customer"} />}
          {bill && bill.mismatches.length > 0 && !bill.resolvedAt && (
            <div className="flex flex-col gap-1.5 rounded-[10px] bg-[#FFF1F4] p-3 text-[13.5px]">
              {bill.mismatches.map((m) => (
                <div key={m.field}>Typed {m.label.toLowerCase()} <b>{m.typed}</b>, the bill shows <b>{m.onBill}</b>.</div>
              ))}
              {portal !== "customer" && (
                <div className="mt-1 flex flex-wrap gap-2">
                  <button type="button" className={btnDark} onClick={() => void settle("bill")}>Accept bill figure{bill.mismatches.length > 1 ? "s" : ""}</button>
                  <button type="button" className={btnLight} onClick={() => void settle("typed")}>Keep typed</button>
                </div>
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {state.readingOn && <button type="button" className={btnDark} onClick={() => start("ai")}>{bill ? "Replace: Easylink AI reads it" : "Easylink AI reads it"}</button>}
            <button type="button" className={state.readingOn ? btnLight : btnDark} onClick={() => start("manual")}>{bill ? "Replace: upload manually" : "Upload manually"}</button>
          </div>
          <ol aria-label="Bill status" className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {TRACK.map((t, i) => (
              <li key={t} className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${done[i] ? "bg-[#E3F6EC] text-[#0A6B3D]" : "bg-[#EEF1F7] text-[#5B6B80]"}`}>{i + 1} · {t}</li>
            ))}
          </ol>
        </>
      )}

      {busy && (
        <p role="status" className="m-0 text-[14px] text-[#334155]">
          {step === "uploading" ? "Uploading your bill…" : step === "reading" ? "Easylink AI is reading your bill…" : "Saving…"}
        </p>
      )}

      {(step === "review" || step === "manual") && (
        <div className="flex flex-col gap-3">
          {step === "review" ? (
            <p className="m-0 text-[14px] text-[#334155]"><b>Check what we found.</b> Edit anything that looks wrong; nothing is saved until you confirm.</p>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-[14px] text-[#334155]">
              <span>{file ? <>Attached: <b>{file.fileName}</b></> : "Attach the bill and type the figures. After you save, Easylink AI checks them against the bill and fills any you left blank."}</span>
              <button type="button" className={btnLight} onClick={() => { setMode("manual"); pick.current?.click(); }}>{file ? "Replace file" : "Attach bill"}</button>
            </div>
          )}
          {file && step === "review" && (
            <button type="button" className="self-start border-0 bg-transparent p-0 text-[13px] font-semibold text-[#1F4FD8] underline" onClick={() => openFileViewer({ url: file.url, name: file.fileName })}>Open the bill</button>
          )}
          <BillFieldsForm figures={figures} onChange={setFigures} unclear={step === "review" ? unclear : []} />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={btnDark} onClick={() => void save()} disabled={!jobId || (!file && !typedSomething)} title={!file && !typedSomething ? "Attach the bill or type at least one figure" : undefined}>{step === "review" ? "Looks right, save" : "Save"}</button>
            <button type="button" className={btnLight} onClick={() => setStep("idle")}>Cancel</button>
            {step === "review" && <button type="button" className="border-0 bg-transparent text-[13px] font-semibold text-[#1F4FD8] underline" onClick={() => setStep("manual")}>Type them yourself instead</button>}
          </div>
        </div>
      )}

      {error && <p role="alert" className="m-0 rounded-[10px] bg-[#FFF1F4] p-2.5 text-[13.5px] text-[#A1002F]">{error}</p>}
    </section>
  );
}
