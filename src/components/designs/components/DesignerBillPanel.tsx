"use client";

import { useRef, useState } from "react";
import { BillFieldsForm } from "@/components/power-bills/PowerBillCard";
import { EMPTY_FIGURES, readBill, uploadBill, type BillField, type BillFigures } from "@/lib/power-bills/client";
import type { DesignPowerBill } from "@/lib/store/designProposalSlice";

/**
 * Platform Designer, energy step (C02): add the power bill, either read by
 * Easylink AI (PDF or photo) or typed in. "Use these figures" fills the bill
 * amount and the grid rate, and the bill travels with the design so the NMI and
 * retailer reach the lead when the design is saved.
 */
export function DesignerBillPanel({ saved, onApply }: { saved: DesignPowerBill | null | undefined; onApply: (bill: DesignPowerBill) => void }) {
  const [open, setOpen] = useState<null | "ai" | "manual">(null);
  const [step, setStep] = useState<"pick" | "uploading" | "reading" | "review">("pick");
  const [figures, setFigures] = useState<BillFigures>(EMPTY_FIGURES);
  const [unclear, setUnclear] = useState<BillField[]>([]);
  const [file, setFile] = useState<{ url: string; fileName: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [readingOn, setReadingOn] = useState(true);
  const pick = useRef<HTMLInputElement | null>(null);

  const begin = (m: "ai" | "manual") => {
    setOpen(m);
    setError(null);
    setFile(null);
    setUnclear([]);
    setFigures(saved ? { ...EMPTY_FIGURES, ...saved } : EMPTY_FIGURES);
    setStep(m === "ai" ? "pick" : "review");
    if (m === "ai") setTimeout(() => pick.current?.click(), 0);
  };

  const onFile = async (f: File | null) => {
    if (!f) return;
    setError(null);
    try {
      setStep("uploading");
      const up = await uploadBill(f);
      setFile({ url: up.url, fileName: up.fileName });
      if (open === "manual") {
        setStep("review");
        return;
      }
      setStep("reading");
      const r = await readBill(up.url);
      setFigures(r.figures);
      setUnclear([...new Set([...r.unclear, ...r.missing])]);
      setStep("review");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Couldn't read the bill";
      if (/not switched on/i.test(msg)) setReadingOn(false);
      setError(`${msg}`);
      setOpen("manual");
      setStep("review");
    }
  };

  const apply = () => {
    onApply({ method: open === "ai" ? "ai" : "manual", fileUrl: file?.url ?? saved?.fileUrl ?? null, fileName: file?.fileName ?? saved?.fileName ?? null, ...figures });
    setOpen(null);
  };

  const btn = "min-h-[40px] flex-1 rounded-[10px] px-3 text-[13px] font-bold";
  return (
    <div className="mt-2 w-full rounded-[14px] bg-white/95 p-3 text-[#0F172A] shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13.5px] font-bold">Your power bill</span>
        {saved && <span className="rounded-full bg-[#E3F6EC] px-2 py-0.5 text-[11.5px] font-bold text-[#0A6B3D]">{saved.method === "ai" ? "Read by Easylink AI" : "Added"}</span>}
      </div>
      <p className="m-0 mt-0.5 text-[12px] leading-snug text-[#475569]">
        {saved
          ? [saved.dailyKwh ? `${saved.dailyKwh} kWh/day` : null, saved.peakRate ? `${saved.peakRate} c/kWh` : null, saved.retailer].filter(Boolean).join(" · ") || "Saved with your design."
          : "Sizes the system to how you really use power, and gives us your NMI and retailer for the meter change later."}
      </p>
      <div className="mt-2 flex gap-2">
        {readingOn && <button type="button" className={`${btn} border-0 bg-[#0B1F4B] text-white`} onClick={() => begin("ai")}>Easylink AI reads it</button>}
        <button type="button" className={`${btn} border border-[#C9D2E6] bg-white text-[#0B1F4B]`} onClick={() => begin("manual")}>Upload manually</button>
      </div>
      <input ref={pick} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0] ?? null); e.target.value = ""; }} />

      {open && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-[rgba(5,11,34,0.6)] p-3" onMouseDown={(e) => e.target === e.currentTarget && setOpen(null)}>
          <div role="dialog" aria-modal="true" aria-label="Add your power bill" className="flex max-h-[92vh] w-full max-w-[640px] flex-col gap-3 overflow-y-auto rounded-[16px] bg-white p-5 text-[#0F172A]">
            <div className="flex items-start gap-2">
              <h3 className="m-0 flex-1 font-source-sans text-[22px] font-bold">{open === "ai" ? "Check what Easylink AI found" : "Upload your bill and type the figures"}</h3>
              <button type="button" aria-label="Close" className="h-10 w-10 rounded-[10px] border-0 bg-[#EEF1F7] text-[18px]" onClick={() => setOpen(null)}>×</button>
            </div>
            {step === "pick" && <p className="m-0 text-[14px] text-[#334155]">Choose a PDF or a photo of your bill.</p>}
            {(step === "uploading" || step === "reading") && <p role="status" className="m-0 text-[14px] text-[#334155]">{step === "uploading" ? "Uploading your bill…" : "Easylink AI is reading your bill…"}</p>}
            {step === "review" && (
              <>
                <p className="m-0 text-[14px] text-[#475569]">
                  {open === "ai" ? "Edit anything that looks wrong. Nothing is saved until you use the figures." : file ? <>Attached: <b>{file.fileName}</b>. Easylink AI checks your figures against it when the design is saved.</> : "Attaching the bill is optional; EasyLink checks typed figures against it."}
                </p>
                {open === "manual" && <button type="button" className="self-start rounded-[10px] border border-[#C9D2E6] bg-white px-3 py-2 text-[13px] font-semibold" onClick={() => pick.current?.click()}>{file ? "Replace bill" : "Attach bill"}</button>}
                <BillFieldsForm figures={figures} onChange={setFigures} unclear={open === "ai" ? unclear : []} />
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="min-h-[44px] rounded-[10px] border-0 bg-[#0B1F4B] px-5 text-[14px] font-bold text-white" onClick={apply}>Use these figures</button>
                  <button type="button" className="min-h-[44px] rounded-[10px] border border-[#C9D2E6] bg-white px-5 text-[14px] font-semibold" onClick={() => setOpen(null)}>Cancel</button>
                </div>
              </>
            )}
            {error && <p role="alert" className="m-0 rounded-[10px] bg-[#FFF1F4] p-2.5 text-[13.5px] text-[#A1002F]">{error}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
