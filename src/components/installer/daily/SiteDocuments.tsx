"use client";

import { useCallback, useEffect, useState } from "react";
import { deleteInstallerCustomerDocument, fetchInstallerCustomerDocuments, uploadInstallerCustomerDocument, type InstallerCustomerDocument } from "@/lib/installers/customer-documents";
import { linkLeadCustomer } from "@/lib/installers/leads";
import { DOC_GROUPS, DOC_TYPES, shortFileName, sortDocuments, type DocType } from "@/lib/installers/site-documents";
import { Modal } from "@/components/jobs/ui";
import { DocumentTrail } from "./DocumentTrail";
import { Labelled, Panel, field, primary, secondary } from "./ui";

const ACCEPT = "application/pdf,image/*,.doc,.docx,.xls,.xlsx,video/mp4,video/quicktime";
const added = (iso: string) => new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "Australia/Sydney" });

function UploadButton({ type, busy, more, onFiles }: { type: DocType | null; busy: boolean; more: boolean; onFiles: (files: File[], type: DocType | null) => void }) {
  const what = type?.label ?? "another document";
  return (
    <label className={`relative inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-[9px] border px-3.5 text-[14px] font-semibold focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-[#2563EB] ${more ? "border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#64748B]" : "border-[#0B1A2E] bg-[#0B1A2E] text-white hover:bg-[#1B3557]"} ${busy ? "opacity-60" : ""}`}>
      {busy ? "Uploading…" : more ? "Add more" : type?.photo ? "Add photo" : "Upload"}
      <input
        type="file"
        multiple
        accept={type?.photo ? "image/*" : ACCEPT}
        aria-label={`Upload ${what}`}
        disabled={busy}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) onFiles(files, type);
        }}
      />
    </label>
  );
}

function FileLine({ doc, onRemove, busy }: { doc: InstallerCustomerDocument; onRemove: (d: InstallerCustomerDocument) => void; busy: boolean }) {
  const issues = Array.isArray(doc.aiIssues) ? (doc.aiIssues as string[]) : [];
  const fix = doc.reviewState === "needs_review" && issues.length > 0;
  return (
    <li className="flex flex-wrap items-center gap-x-3 text-[13.5px]">
      <a href={doc.url} target="_blank" rel="noopener" className="min-w-0 break-all py-1.5 font-medium text-[#0B4A7A]">{shortFileName(doc.fileName)}</a>
      <span className="text-[#5B6B80]">{[doc.uploadedBy, added(doc.createdAt)].filter(Boolean).join(", ")}</span>
      <button type="button" disabled={busy} onClick={() => onRemove(doc)} aria-label={`Remove ${shortFileName(doc.fileName)}`} className="min-h-8 px-1 text-[13px] font-semibold text-[#B42318] underline underline-offset-2">Remove</button>
      {fix ? <span className="w-full pb-1 text-[#B42318]">{issues.join(". ")}</span> : null}
    </li>
  );
}

/**
 * Every document and photo for one site, each with its own upload button:
 * site documents, contract and approvals, and installation documents. Files
 * are private and open in the shared viewer.
 */
export function SiteDocuments({ leadId, customerId, email, onLinked, onChanged }: { leadId: string; customerId: string | null; email: string | null; onLinked: () => void; onChanged?: () => void }) {
  const [docs, setDocs] = useState<InstallerCustomerDocument[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [removing, setRemoving] = useState<InstallerCustomerDocument | null>(null);
  const [reason, setReason] = useState("");
  const [trail, setTrail] = useState(0);
  const closeRemove = useCallback(() => setRemoving(null), []);

  const load = useCallback(async () => {
    if (!customerId) return;
    try {
      setDocs(await fetchInstallerCustomerDocuments(customerId));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load the documents");
    }
  }, [customerId]);
  useEffect(() => {
    void load();
  }, [load]);

  async function upload(files: File[], type: DocType | null) {
    if (!customerId) return;
    setBusy(type?.key ?? "other");
    setError(null);
    setSaid(null);
    let done = 0;
    try {
      for (const file of files) {
        await uploadInstallerCustomerDocument(customerId, file, { leadId, type: type?.key });
        done += 1;
      }
      setSaid(`${type?.label ?? "Document"} uploaded${done > 1 ? ` (${done} files)` : ""}.`);
    } catch (e) {
      const why = e instanceof Error ? e.message : "The upload didn't work";
      setError(done ? `${done} of ${files.length} uploaded. ${why}` : why);
    } finally {
      setBusy(null);
      if (done) {
        setTrail((n) => n + 1);
        await load();
        onChanged?.();
      }
    }
  }

  async function remove(d: InstallerCustomerDocument) {
    setBusy(d.id);
    setSaid(null);
    try {
      await deleteInstallerCustomerDocument(d.id, reason.trim() || undefined);
      setRemoving(null);
      setTrail((n) => n + 1);
      setSaid("Removed. You can put it back from the document trail below.");
      await load();
      onChanged?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't remove");
    } finally {
      setBusy(null);
    }
  }

  if (!customerId) return <NeedsAccount leadId={leadId} email={email} onLinked={onLinked} />;

  const { byType, other } = sortDocuments(docs ?? [], leadId);
  return (
    <div className="grid gap-4">
      {error ? <p role="alert" className="m-0 rounded-[10px] bg-[#FEE2E2] px-4 py-3 text-[14px] text-[#7F1D1D]">{error}</p> : null}
      <p role="status" aria-live="polite" className={said ? "m-0 rounded-[10px] bg-[#DCFCE7] px-4 py-3 text-[14px] font-semibold text-[#14532D]" : "sr-only"}>{said}</p>
      {!docs && !error ? <p className="m-0 text-[14px] text-[#5B6B80]">Loading…</p> : null}
      {docs
        ? DOC_GROUPS.map((g) => {
            const types = DOC_TYPES.filter((t) => t.group === g.key);
            const have = types.filter((t) => byType[t.key]?.length).length;
            return (
              <Panel key={g.key} title={g.label} note={g.help} aside={<span className="text-[14px] font-semibold text-[#334155]">{have} of {types.length} in</span>}>
                <ul className="m-0 list-none p-0">
                  {types.map((t) => {
                    const files = byType[t.key] ?? [];
                    return (
                      <li key={t.key} className="flex items-start gap-3 border-t border-[#EEF2F6] py-3">
                        <span aria-hidden="true" className={`mt-2 flex size-6 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${files.length ? "bg-[#16A34A] text-white" : "border-2 border-[#94A3B8]"}`}>{files.length ? "✓" : ""}</span>
                        <div className="min-w-0 flex-1">
                          <div className="flex min-h-10 flex-col justify-center">
                            <span className="text-[15px] font-semibold text-[#0F172A]">{t.label}</span>
                            {!files.length ? <span className="text-[13px] text-[#5B6B80]">Not uploaded{t.help ? `. ${t.help}` : ""}</span> : null}
                          </div>
                          {files.length ? <ul className="m-0 list-none p-0">{files.map((d) => <FileLine key={d.id} doc={d} busy={busy === d.id} onRemove={(x) => (setReason(""), setError(null), setRemoving(x))} />)}</ul> : null}
                        </div>
                        <UploadButton type={t} busy={busy === t.key} more={files.length > 0} onFiles={(f, x) => void upload(f, x)} />
                      </li>
                    );
                  })}
                </ul>
              </Panel>
            );
          })
        : null}
      {docs ? (
        <Panel title="Anything else" note="Plans, letters, strata approval or any other file for this site." aside={<UploadButton type={null} busy={busy === "other"} more={other.length > 0} onFiles={(f, x) => void upload(f, x)} />}>
          {other.length ? <ul className="m-0 list-none p-0">{other.map((d) => <FileLine key={d.id} doc={d} busy={busy === d.id} onRemove={(x) => (setReason(""), setError(null), setRemoving(x))} />)}</ul> : <p className="m-0 text-[14px] text-[#5B6B80]">Nothing here yet.</p>}
        </Panel>
      ) : null}
      <DocumentTrail key={trail} customerId={customerId} onChanged={() => (void load(), onChanged?.())} />
      {removing ? (
        <Modal title="Remove this document?" onClose={closeRemove}>
          <form className="flex flex-col gap-4 text-[14.5px]" onSubmit={(e) => (e.preventDefault(), void remove(removing))}>
            <p className="m-0"><b className="break-all">{shortFileName(removing.fileName)}</b> comes off this job for everyone. The trail keeps your name, and anyone in your team can put it back.</p>
            <Labelled label="Reason (optional)"><input className={field} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} /></Labelled>
            {error ? <p role="alert" className="m-0 text-[#B42318]">{error}</p> : null}
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={primary} disabled={busy === removing.id}>{busy === removing.id ? "Removing…" : "Remove"}</button>
              <button type="button" className={secondary} onClick={closeRemove}>Cancel</button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}

/** Files are kept with the customer's account, so a lead without one needs an email first. */
function NeedsAccount({ leadId, email, onLinked }: { leadId: string; email: string | null; onLinked: () => void }) {
  const [value, setValue] = useState(email ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Panel title="Add the customer's email to start uploading" note="Documents are kept with the customer's account. No email is sent to them now.">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          linkLeadCustomer(leadId, value.trim())
            .then(onLinked)
            .catch((err: unknown) => setError(err instanceof Error ? err.message : "That didn't save"))
            .finally(() => setBusy(false));
        }}
      >
        <div className="w-full max-w-[360px]">
          <Labelled label="Customer's email">
            <input className={field} type="email" required value={value} onChange={(e) => setValue(e.target.value)} data-clarity-mask="true" />
          </Labelled>
        </div>
        <button type="submit" className={primary} disabled={busy || !value.includes("@")}>{busy ? "Saving…" : "Save and start uploading"}</button>
      </form>
      {error ? <p role="alert" className="m-0 mt-3 text-[14px] text-[#B42318]">{error}</p> : null}
    </Panel>
  );
}
