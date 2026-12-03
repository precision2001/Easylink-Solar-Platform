"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Btn, Card, Field, inputCls, Modal, Pill } from "@/components/jobs/ui";
import { AiNotConnectedError } from "@/lib/ai-platform/client";
import { market, type InstallerVetting, type VettingInput } from "@/lib/ai-platform/market";

const STATES = ["NSW", "VIC", "QLD", "SA", "WA", "TAS", "ACT", "NT"];
const blank = (): VettingInput => ({
  businessName: "",
  abn: "",
  licence: { number: "", state: "NSW", expiry: "" },
  accreditation: { number: "", expiry: "", battery: false },
  insurance: { insurer: "", expiry: "", coverMillions: 10 },
});

/**
 * Installer portal → Ready Deals / Ready Sites: the installer's marketplace
 * approval. Until EasyLink has checked their ABN, licence, SAA accreditation
 * and insurance (and they're current), they can't sell deals or buy and pass
 * on sites. `onChange` tells the page when the status may have changed.
 */
export function VettingPanel({ onChange }: { onChange?: (ok: boolean) => void }) {
  const [v, setV] = useState<InstallerVetting | null>(null);
  const [problems, setProblems] = useState<string[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [open, setOpen] = useState(false);
  // Kept in a ref so a new callback each render doesn't reload the panel.
  const changed = useRef(onChange);
  useEffect(() => {
    changed.current = onChange;
  }, [onChange]);

  const load = useCallback(
    () =>
      market
        .vetting<{ vetting: InstallerVetting | null; problems: string[] }>("installer")
        .then((r) => {
          setV(r.vetting);
          setProblems(r.problems);
          changed.current?.(r.problems.length === 0);
        })
        .catch((e) => e instanceof AiNotConnectedError && setOffline(true)),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);

  if (offline || problems === null) return null;
  const approved = problems.length === 0;
  if (approved) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#A7E3BD] bg-[#F0FDF4] px-4 py-2.5 text-[13.5px] text-[#14532D]">
        <span>
          <strong>Approved for the marketplace.</strong> Licence, accreditation and insurance current
          {v ? ` (insurance to ${day(v.insurance.expiry)})` : ""}.
        </span>
        <Btn small kind="ghost" onClick={() => setOpen(true)}>
          Update details
        </Btn>
        {open && <VettingForm initial={v} onClose={() => setOpen(false)} onSaved={() => (setOpen(false), load())} />}
      </div>
    );
  }
  const label = !v ? "Not approved yet" : v.status === "submitted" ? "With EasyLink to check" : v.status === "changes_needed" ? "Changes needed" : v.status === "suspended" ? "Suspended" : "Expired details";
  return (
    <Card tone="warn" title="Get approved for the marketplace" aside={<Pill tone={v?.status === "submitted" ? "info" : "warn"}>{label}</Pill>}>
      <p className="m-0 text-[14px] text-[#334155]">
        Before you can publish Ready Deals, or buy or pass on Ready Sites, EasyLink checks your ABN, electrical contractor licence, SAA accreditation and public
        liability insurance. Customers see your ABN and accreditation number before they buy.
      </p>
      <ul className="m-0 pl-5 text-[13.5px] text-[#92400E]">
        {problems.map((p) => (
          <li key={p}>{p}</li>
        ))}
        {v?.status === "changes_needed" && v.review?.note && <li>EasyLink: {v.review.note}</li>}
      </ul>
      {v?.status !== "suspended" && (
        <div className="flex justify-end">
          <Btn onClick={() => setOpen(true)}>{v ? "Update my details" : "Send my details"}</Btn>
        </div>
      )}
      {open && <VettingForm initial={v} onClose={() => setOpen(false)} onSaved={() => (setOpen(false), load())} />}
    </Card>
  );
}

function VettingForm({ initial, onClose, onSaved }: { initial: InstallerVetting | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<VettingInput>(() =>
    initial ? { businessName: initial.businessName, abn: initial.abn, licence: { ...initial.licence }, accreditation: { ...initial.accreditation }, insurance: { ...initial.insurance } } : blank(),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await market.submitVetting("installer", f);
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal wide title="Your business details for the marketplace" onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={(e) => (e.preventDefault(), save())}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Business name (as on the ABN)">
            <input className={inputCls} value={f.businessName} onChange={(e) => setF({ ...f, businessName: e.target.value })} autoComplete="organization" required />
          </Field>
          <Field label="ABN" hint="11 digits">
            <input className={inputCls} value={f.abn} inputMode="numeric" onChange={(e) => setF({ ...f, abn: e.target.value })} required />
          </Field>
        </div>
        <fieldset className="m-0 grid grid-cols-1 gap-3 border-0 p-0 sm:grid-cols-3">
          <legend className="mb-1 text-[14px] font-bold text-[#0F172A]">Electrical contractor licence</legend>
          <Field label="Licence number">
            <input className={inputCls} value={f.licence.number} onChange={(e) => setF({ ...f, licence: { ...f.licence, number: e.target.value } })} required />
          </Field>
          <Field label="State">
            <select className={inputCls} value={f.licence.state} onChange={(e) => setF({ ...f, licence: { ...f.licence, state: e.target.value } })}>
              {STATES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Expiry">
            <input className={inputCls} type="date" value={f.licence.expiry} onChange={(e) => setF({ ...f, licence: { ...f.licence, expiry: e.target.value } })} required />
          </Field>
        </fieldset>
        <fieldset className="m-0 grid grid-cols-1 gap-3 border-0 p-0 sm:grid-cols-3">
          <legend className="mb-1 text-[14px] font-bold text-[#0F172A]">SAA accreditation</legend>
          <Field label="Accreditation number">
            <input className={inputCls} value={f.accreditation.number} onChange={(e) => setF({ ...f, accreditation: { ...f.accreditation, number: e.target.value } })} required />
          </Field>
          <Field label="Expiry">
            <input className={inputCls} type="date" value={f.accreditation.expiry} onChange={(e) => setF({ ...f, accreditation: { ...f.accreditation, expiry: e.target.value } })} required />
          </Field>
          <label className="flex items-center gap-2 self-end pb-1.5 text-[13.5px] text-[#0F172A]">
            <input type="checkbox" checked={f.accreditation.battery} onChange={(e) => setF({ ...f, accreditation: { ...f.accreditation, battery: e.target.checked } })} />
            Battery endorsement
          </label>
        </fieldset>
        <fieldset className="m-0 grid grid-cols-1 gap-3 border-0 p-0 sm:grid-cols-3">
          <legend className="mb-1 text-[14px] font-bold text-[#0F172A]">Public liability insurance</legend>
          <Field label="Insurer">
            <input className={inputCls} value={f.insurance.insurer} onChange={(e) => setF({ ...f, insurance: { ...f.insurance, insurer: e.target.value } })} required />
          </Field>
          <Field label="Expiry">
            <input className={inputCls} type="date" value={f.insurance.expiry} onChange={(e) => setF({ ...f, insurance: { ...f.insurance, expiry: e.target.value } })} required />
          </Field>
          <Field label="Cover ($ million)" hint="At least $5 million">
            <input className={inputCls} type="number" min={0} value={f.insurance.coverMillions} onChange={(e) => setF({ ...f, insurance: { ...f.insurance, coverMillions: Number(e.target.value) || 0 } })} />
          </Field>
        </fieldset>
        <p className="m-0 text-[12.5px] text-[#475569]">
          EasyLink checks these against the ABN Lookup, your state&apos;s licence register and the SAA accreditation list, and asks for your insurance certificate.
          Any change goes back to EasyLink to check.
        </p>
        {error && <p className="m-0 rounded-[10px] bg-[#FEF2F2] p-3 text-[13.5px] text-[#991B1B]">{error}</p>}
        <div className="flex justify-end gap-2">
          <Btn kind="secondary" onClick={onClose}>
            Cancel
          </Btn>
          <Btn type="submit" disabled={busy}>
            {busy ? "Sending…" : "Send to EasyLink"}
          </Btn>
        </div>
      </form>
    </Modal>
  );
}

const day = (iso: string) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }) : "");
