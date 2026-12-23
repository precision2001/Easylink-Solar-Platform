/**
 * Installer Portal: the documents and photos one site needs, and where each
 * upload belongs. Used by the customer record's Documents tab and by the crew's
 * On site page, so a photo taken on a phone lands in the same place the office
 * looks for it.
 *
 * The file itself is the source of truth: its name starts with the document's
 * name ("Switchboard photo - IMG_0142.jpg"), which is also what EasyLink staff
 * and the customer see. Once EasyLink AI has read a file its label is used too.
 */
export type DocGroupKey = "site" | "approval" | "install";
export type DocType = {
  key: string;
  label: string;
  group: DocGroupKey;
  /** Photo first: phones open the camera. */
  photo?: boolean;
  help?: string;
  /** Labels EasyLink AI may give this document (backend document-rules.ts). */
  ai?: string[];
};

export const DOC_GROUPS: { key: DocGroupKey; label: string; help: string }[] = [
  { key: "site", label: "Site documents", help: "From the first call and the site visit." },
  { key: "approval", label: "Contract and approvals", help: "Before the install can go ahead." },
  { key: "install", label: "Installation documents", help: "On install day and at handover." },
];

export const DOC_TYPES: DocType[] = [
  { key: "power_bill", label: "Power bill", group: "site", ai: ["electricity_bill", "electricity bill", "power bill", "bill"] },
  { key: "switchboard_photo", label: "Switchboard photo", group: "site", photo: true, ai: ["switchboard"] },
  { key: "meter_photo", label: "Meter photo", group: "site", photo: true, ai: ["meter_photo", "meter", "meter photo"] },
  { key: "roof_photos", label: "Roof photos", group: "site", photo: true, ai: ["roof"] },
  { key: "site_visit", label: "Site visit form", group: "site" },
  { key: "contract", label: "Signed contract", group: "approval", ai: ["contract", "signed contract"] },
  { key: "network_approval", label: "Network approval", group: "approval", ai: ["network_approval", "network approval"] },
  { key: "swms", label: "SWMS and risk assessment", group: "install", ai: ["swms", "risk assessment"], help: "Or sign both on the On site page." },
  { key: "before_photos", label: "Photos before work", group: "install", photo: true },
  { key: "array_photos", label: "Panel and roof fixing photos", group: "install", photo: true },
  { key: "inverter_battery_photos", label: "Inverter and battery photos", group: "install", photo: true, ai: ["inverter", "battery"] },
  { key: "switchboard_after", label: "Finished switchboard photo", group: "install", photo: true },
  { key: "serials", label: "Serial number photos", group: "install", photo: true, ai: ["serial"] },
  { key: "commissioning", label: "Commissioning results", group: "install", ai: ["commissioning", "test results"] },
  { key: "coc", label: "Electrical certificate", group: "install", ai: ["coc", "ccew", "certificate of compliance", "electrical safety certificate"], help: "CCEW in NSW." },
  { key: "handover", label: "Customer handover form", group: "install" },
];

/** The On site page's photo slots, filed under the document they belong to. */
export const SLOT_TO_DOC: Record<string, string> = {
  site_before: "before_photos",
  array: "array_photos",
  roof_fixings: "array_photos",
  inverter: "inverter_battery_photos",
  battery: "inverter_battery_photos",
  isolator: "switchboard_after",
  switchboard: "switchboard_after",
  signage: "switchboard_after",
  meter: "meter_photo",
  serial_plate: "serials",
};

export const docType = (key: string) => DOC_TYPES.find((d) => d.key === key) ?? null;

const SEP = " - ";

/** The name a file is stored under: what it is first, then its own name. */
export function documentFileName(key: string, original: string): string {
  const t = docType(key);
  const name = original.trim() || "file";
  if (!t || name.startsWith(t.label + SEP)) return name;
  const full = t.label + SEP + name;
  if (full.length <= 200) return full;
  // Keep the extension when a very long name is cut.
  const ext = /\.[A-Za-z0-9]{1,5}$/.exec(name)?.[0] ?? "";
  return full.slice(0, 200 - ext.length) + ext;
}

export type FiledDocument = { fileName: string; aiLabels?: unknown };

/** Which document an uploaded file is, or null when nobody has said yet. */
export function documentKeyOf(doc: FiledDocument): string | null {
  // Longest first, so one label can't claim another that starts the same way.
  const named = [...DOC_TYPES].sort((a, b) => b.label.length - a.label.length).find((t) => doc.fileName.startsWith(t.label + SEP));
  if (named) return named.key;
  const labels = Array.isArray(doc.aiLabels) ? (doc.aiLabels as { label?: unknown }[]) : [];
  for (const l of labels) {
    const said = String(l?.label ?? "").toLowerCase().trim();
    const hit = said && DOC_TYPES.find((t) => t.ai?.includes(said));
    if (hit) return hit.key;
  }
  return null;
}

/** The file's own name, without the document name in front. */
export function shortFileName(fileName: string): string {
  const key = documentKeyOf({ fileName });
  const label = key ? docType(key)!.label + SEP : "";
  return label && fileName.startsWith(label) ? fileName.slice(label.length) : fileName;
}

/** A job's files sorted under each document, and the ones nobody has sorted. */
export function sortDocuments<T extends FiledDocument & { leadId?: string | null }>(docs: T[], leadId: string) {
  const mine = docs.filter((d) => !d.leadId || d.leadId === leadId);
  const byType: Record<string, T[]> = {};
  const other: T[] = [];
  for (const d of mine) {
    const key = documentKeyOf(d);
    if (key) (byType[key] ??= []).push(d);
    else other.push(d);
  }
  return { byType, other, total: mine.length };
}
