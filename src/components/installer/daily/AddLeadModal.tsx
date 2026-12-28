"use client";

import Link from "next/link";
import { useState } from "react";
import { Modal } from "@/components/jobs/ui";
import { createInstallerCustomer } from "@/lib/installers/customers";
import { dialable, recordHref, splitName } from "@/lib/installers/daily-work";
import { createInstallerLead, fetchInstallerLeadForCustomer, fetchInstallerLeads, patchInstallerLead, type InstallerLeadSummary } from "@/lib/installers/leads";
import { Labelled, LEAD_SOURCES, PROJECT_TYPES, field, primary, secondary } from "./ui";

const EMPTY = { name: "", phone: "", email: "", address: "", source: "", projectType: "", notes: "" };

/**
 * Add a lead by hand. A name and a phone number are enough. With an email the
 * customer's account is set up too, so documents can be filed straight away.
 */
export function AddLeadModal({ onClose, onAdded }: { onClose: () => void; onAdded: (leadId: string) => void }) {
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [same, setSame] = useState<InstallerLeadSummary | null>(null);
  const [linked, setLinked] = useState<string | null>(null);
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));

  const phone = dialable(f.phone);
  const email = f.email.trim();
  const ready = f.name.trim().length > 1 && (!!phone || email.includes("@"));

  /** Warn before a customer goes in twice. The server matches a number however it was typed. */
  async function checkPhone() {
    setSame(null);
    if (!phone) return;
    try {
      const r = await fetchInstallerLeads({ page: 1, limit: 1, search: f.phone.trim() });
      setSame(r.leads[0] ?? null);
    } catch {
      /* only a warning: saving still works */
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    const extra = {
      ...(f.source ? { source: f.source } : {}),
      ...(f.projectType ? { projectType: f.projectType } : {}),
      ...(f.notes.trim() ? { notes: f.notes.trim() } : {}),
    };
    const contact = { ...(f.phone.trim() ? { phone: f.phone.trim() } : {}), ...(f.address.trim() ? { address: f.address.trim() } : {}) };
    try {
      const { firstName, lastName } = splitName(f.name);
      if (email && lastName) {
        let customerId: string | null = null;
        try {
          customerId = (await createInstallerCustomer({ firstName, lastName, email, ...contact })).id;
        } catch (err) {
          if (!/already/i.test(err instanceof Error ? err.message : "")) throw err;
        }
        if (customerId) {
          const { leadId } = await fetchInstallerLeadForCustomer(customerId);
          // The lead is saved by now: a failed extra must not look like a failed lead.
          if (Object.keys(extra).length) await patchInstallerLead(leadId, extra).catch(() => undefined);
          onAdded(leadId);
          return;
        }
      }
      const lead = await createInstallerLead({
        customerName: f.name.trim(),
        ...(contact.phone ? { customerPhone: contact.phone } : {}),
        ...(contact.address ? { address: contact.address } : {}),
        ...(email ? { customerEmail: email } : {}),
        ...extra,
      });
      if (email && lastName) setLinked(lead.id);
      else onAdded(lead.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The lead didn't save");
    } finally {
      setBusy(false);
    }
  }

  if (linked)
    return (
      <Modal title="Lead added" onClose={() => onAdded(linked)}>
        <p className="m-0 text-[15px] text-[#0F172A]">
          {f.name.trim()} is in your leads. {email} already has an EasyLink account, so ask EasyLink to link it before you upload documents for this customer.
        </p>
        <button type="button" className={`${primary} mt-4`} onClick={() => onAdded(linked)}>
          Open the lead
        </button>
      </Modal>
    );

  return (
    <Modal title="Add a lead" onClose={onClose}>
      <form onSubmit={(e) => void save(e)} className="grid gap-3.5" data-clarity-mask="true">
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Labelled label="Name">
            <input className={field} autoFocus autoComplete="off" value={f.name} onChange={set("name")} placeholder="First and last name" required />
          </Labelled>
          <Labelled label="Mobile or phone">
            <input className={field} type="tel" autoComplete="off" value={f.phone} onChange={set("phone")} onBlur={() => void checkPhone()} />
          </Labelled>
        </div>
        {same ? (
          <p role="status" className="m-0 rounded-[9px] bg-[#FEF3C7] px-3 py-2.5 text-[14px] text-[#78350F]">
            {same.customerName} already has this number.{" "}
            <Link href={recordHref(same.id)} className="font-bold text-[#78350F] underline">
              Open their record
            </Link>
          </p>
        ) : null}
        <Labelled label="Email" hint="Needed before you can upload documents or send a quote.">
          <input className={field} type="email" autoComplete="off" value={f.email} onChange={set("email")} />
        </Labelled>
        <Labelled label="Site address">
          <input className={field} autoComplete="off" value={f.address} onChange={set("address")} placeholder="Street, suburb, postcode" />
        </Labelled>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Labelled label="What they want">
            <select className={field} value={f.projectType} onChange={set("projectType")}>
              <option value="">Not sure yet</option>
              {PROJECT_TYPES.map(([k, l]) => (
                <option key={k} value={k}>{l}</option>
              ))}
            </select>
          </Labelled>
          <Labelled label="Where they came from">
            <select className={field} value={f.source} onChange={set("source")}>
              <option value="">Choose…</option>
              {LEAD_SOURCES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Labelled>
        </div>
        <Labelled label="Notes">
          <textarea className={`${field} h-auto min-h-20 py-2`} rows={3} value={f.notes} onChange={set("notes")} />
        </Labelled>
        {error ? <p role="alert" className="m-0 rounded-[9px] bg-[#FEE2E2] px-3 py-2.5 text-[14px] text-[#7F1D1D]">{error}</p> : null}
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className={primary} disabled={!ready || busy}>{busy ? "Saving…" : "Save lead"}</button>
          <button type="button" className={secondary} onClick={onClose}>Cancel</button>
          {!ready ? <span className="text-[13px] text-[#5B6B80]">Add a name and a phone number or email.</span> : null}
        </div>
      </form>
    </Modal>
  );
}
