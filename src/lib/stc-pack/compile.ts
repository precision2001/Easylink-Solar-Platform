import type { CompiledStcPack, EquipmentKind, FormKind, Party, SignatureRecord } from "./types";

/**
 * Build a compiled pack from the fields the document checker already stores
 * (`aiExtracted` on each file, plus the accepted quote and the lead).
 * Returns null when there is no STC assignment form to check: the caller then
 * keeps the backend's own result.
 */

type Fields = Record<string, string>;
type Doc = { leadId?: string | null; aiLabels?: unknown; aiExtracted?: unknown };

export type CompileInput = {
  leadId: string;
  lead?: {
    customerName?: string | null;
    customerEmail?: string | null;
    customerPhone?: string | null;
    address?: string | null;
  } | null;
  quote?: {
    systemKw?: number | null;
    panelCount?: number | null;
    batteryKwh?: number | null;
    stcDiscountCents?: number | null;
    status?: string | null;
  } | null;
  documents: Doc[];
};

const PARTIES: Party[] = ["customer", "installer", "designer", "retailer"];

const yes = (v: string | undefined) => !!v && !["", "no", "none", "missing", "false", "unsigned", "-"].includes(v.trim().toLowerCase());

function fieldsOf(doc: Doc): Fields {
  const raw = doc.aiExtracted;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Fields = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "string") out[k] = v;
    else if (typeof v === "number" && Number.isFinite(v)) out[k] = String(v);
  }
  return out;
}

function labelsOf(doc: Doc): string[] {
  if (!Array.isArray(doc.aiLabels)) return [];
  return doc.aiLabels
    .map((row) => (row && typeof row === "object" && "label" in row ? String((row as { label: unknown }).label) : ""))
    .filter(Boolean);
}

function isStc(doc: Doc): boolean {
  const labels = labelsOf(doc).join(" ").toLowerCase();
  return labels.includes("stc") || labels.includes("assignment");
}

function num(v: string | undefined): number | null {
  if (v == null || v.trim() === "") return null;
  const n = Number(String(v).replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function list(v: string | undefined): string[] {
  return v ? v.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean) : [];
}

function day(v: string | undefined): string | null {
  if (!v) return null;
  const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = v.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (!dmy) return null;
  return `${dmy[3]}-${dmy[2]!.padStart(2, "0")}-${dmy[1]!.padStart(2, "0")}`;
}

function postcodeFrom(address: string | null | undefined): string | null {
  const match = address?.match(/\b(\d{4})\b/);
  return match?.[1] ?? null;
}

function serials(kind: EquipmentKind, values: string[]) {
  return values.map((serial) => ({ kind, serial }));
}

export function compilePack(input: CompileInput): { pack: CompiledStcPack; spvVerified: string[] } | null {
  const docs = input.documents.filter((d) => !d.leadId || d.leadId === input.leadId);
  const stcDocs = docs.filter(isStc).map(fieldsOf);
  if (!stcDocs.length) return null;
  const solar = stcDocs.find((f) => (f.system ?? "solar").toLowerCase().startsWith("solar")) ?? stcDocs[0]!;
  const battery = stcDocs.find((f) => (f.system ?? "").toLowerCase().startsWith("battery")) ?? null;
  const read = ["customerSignature", "installerSignature", "ratedKw", "panelCount", "stcCount", "panelSerials", "installDate"];
  if (!read.some((key) => solar[key] || battery?.[key])) return null;
  const hasBattery = !!battery;
  const coc = docs.map(fieldsOf).find((f) => f.electricianLicence) ?? {};
  const photos = docs.map(fieldsOf);
  const quote = input.quote ?? null;
  const lead = input.lead ?? null;

  const forms: FormKind[] = hasBattery ? ["solar", "battery"] : ["solar"];
  const signatures: SignatureRecord[] = [];
  for (const form of forms) {
    const source = form === "battery" ? (battery ?? {}) : solar;
    for (const party of PARTIES) {
      const signedOn = day(source[`${party}SignedOn`]);
      signatures.push({
        form,
        party,
        signed: yes(source[`${party}Signature`]),
        signedOn,
        source: "e-sign",
      });
    }
  }

  const panelSerials = list(solar.panelSerials);
  const inverterSerials = list(solar.inverterSerials ?? battery?.inverterSerials);
  const batterySerials = list(battery?.batterySerials);
  const photographed = photos.flatMap((f) => list(f.photoSerials));
  const geotagDistance = photos.map((f) => num(f.geotagDistanceM)).find((n) => n != null);
  const geotagDay = photos.map((f) => day(f.geotagTakenOn)).find(Boolean) ?? null;
  const zone = num(solar.zone);
  const address = solar.address || lead?.address || null;

  const accreditation = (["installer", "designer"] as const).flatMap((role) => {
    const number = solar[`${role}Accreditation`] ?? null;
    const expiresOn = day(solar[`${role}AccreditationExpiry`]);
    if (!number && !expiresOn) return [];
    return [{ role, number, expiresOn }];
  });

  const formDiscount = num(solar.discount);
  const batteryDiscount = num(battery?.discount);
  const discountOnFormCents =
    formDiscount == null ? null : Math.round(formDiscount * 100) + Math.round((batteryDiscount ?? 0) * 100);

  const pack: CompiledStcPack = {
    installDate: day(solar.installDate),
    postcode: solar.postcode || postcodeFrom(address),
    statedZone: zone && zone >= 1 && zone <= 4 ? (zone as 1 | 2 | 3 | 4) : null,
    hasBattery,
    panelCount: num(solar.panelCount) ?? quote?.panelCount ?? null,
    panelWatts: num(solar.panelWatts),
    statedKw: num(solar.ratedKw) ?? quote?.systemKw ?? null,
    inverterKw: num(solar.inverterKw),
    inverterKind: solar.inverterKind === "string" || solar.inverterKind === "hybrid" ? solar.inverterKind : hasBattery ? "hybrid" : "string",
    panelModel: solar.panelModel ?? null,
    inverterModel: solar.inverterModel ?? null,
    batteryModel: battery?.batteryModel ?? null,
    batteryUsableKwh: hasBattery ? (num(battery?.usableKwh) ?? quote?.batteryKwh ?? null) : null,
    solarStcsClaimed: num(solar.stcCount),
    batteryStcsClaimed: hasBattery ? num(battery?.stcCount) : null,
    signatures,
    formSerials: [...serials("panel", panelSerials), ...serials("inverter", inverterSerials), ...serials("battery", batterySerials)],
    bomSerials: [
      ...serials("panel", list(solar.bomPanelSerials)),
      ...serials("inverter", list(solar.bomInverterSerials)),
      ...serials("battery", list(battery?.bomBatterySerials)),
    ],
    // A single serial list on the form counts as the scan when no separate scan was stored.
    scannedSerials: [
      ...serials("panel", list(solar.scannedPanelSerials).length ? list(solar.scannedPanelSerials) : panelSerials),
      ...serials("inverter", list(solar.scannedInverterSerials).length ? list(solar.scannedInverterSerials) : inverterSerials),
      ...serials("battery", list(battery?.scannedBatterySerials).length ? list(battery?.scannedBatterySerials) : batterySerials),
    ],
    photographedSerials: photographed,
    geotag: geotagDistance != null && geotagDay ? { distanceM: geotagDistance, takenOn: geotagDay } : null,
    accreditation,
    electricianLicence: coc.electricianLicence ?? solar.electricianLicence ?? null,
    contacts: {
      customerName: lead?.customerName ?? solar.customerName ?? null,
      siteAddress: lead?.address ?? solar.address ?? null,
      customerPhone: lead?.customerPhone ?? null,
      customerEmail: lead?.customerEmail ?? null,
      installerName: solar.installerName ?? null,
      installerPhone: solar.installerPhone ?? null,
      installerAbn: solar.installerAbn ?? null,
      formCustomerName: solar.customerName ?? null,
      formAddress: solar.address ?? null,
      formPhone: solar.customerPhone ?? solar.installerPhone ?? null,
      formEmail: solar.customerEmail ?? null,
      formInstallerName: solar.installerName ?? null,
    },
    discountOnFormCents,
    discountOnInvoiceCents: quote?.stcDiscountCents ?? null,
  };

  return { pack, spvVerified: list(solar.spvVerifiedSerials).map((s) => s.toUpperCase()) };
}
