import type { AbnLookup, CecCatalogue, SpvVerifier } from "./adapters";
import { isUnreadable, READ_CONFIDENCE, type UnstructuredReader } from "./reader";
import { expectedBattery, expectedSolar, priceFor, ratioLimit, zoneForPostcode, type Zone } from "./tables";
import type { CompiledStcPack, EquipmentKind, FormKind, Party, StcCheck, StcResult } from "./types";

export type RuleDeps = {
  reader: UnstructuredReader;
  spv: SpvVerifier;
  cec: CecCatalogue;
  abn: AbnLookup;
};

const PARTIES: Party[] = ["customer", "installer", "designer", "retailer"];
const DAY = 24 * 60 * 60 * 1000;

const worst = (results: StcResult[]): StcResult => (results.includes("fix") ? "fix" : results.includes("check") ? "check" : "pass");

const formsOf = (pack: CompiledStcPack): FormKind[] => (pack.hasBattery ? ["solar", "battery"] : ["solar"]);

function arrayKw(pack: CompiledStcPack): number | null {
  if (pack.panelCount != null && pack.panelWatts != null) return Math.round(pack.panelCount * pack.panelWatts) / 1000;
  return pack.statedKw;
}

function decidedZone(pack: CompiledStcPack): { zone: Zone | null; from: "postcode" | "form" | "none"; stated: Zone | null } {
  const fromPostcode = zoneForPostcode(pack.postcode);
  if (fromPostcode) return { zone: fromPostcode, from: "postcode", stated: pack.statedZone };
  if (pack.statedZone) return { zone: pack.statedZone, from: "form", stated: pack.statedZone };
  return { zone: null, from: "none", stated: pack.statedZone };
}

function addDays(iso: string, days: number): string {
  const t = Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
  return new Date(t + days * DAY).toISOString().slice(0, 10);
}

const digits = (s: string) => s.replace(/\D/g, "").replace(/^61/, "0");

function normAddress(s: string): string {
  return s
    .toLowerCase()
    .replace(/[.,]/g, " ")
    .replace(/\broad\b/g, "rd")
    .replace(/\bstreet\b/g, "st")
    .replace(/\bavenue\b/g, "ave")
    .replace(/\s+/g, " ")
    .trim();
}

const normName = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

function serials(pack: CompiledStcPack, kind: EquipmentKind, field: "formSerials" | "bomSerials" | "scannedSerials"): string[] {
  return pack[field].filter((s) => s.kind === kind).map((s) => s.serial.trim().toUpperCase());
}

/** 1. Signatures on every required form for customer, installer, designer and retailer. */
export async function ruleSignatures(pack: CompiledStcPack, deps: RuleDeps): Promise<StcCheck> {
  const rule = "Signatures on both assignment forms";
  const problems: { result: StcResult; text: string }[] = [];
  const scans = new Map<FormKind, Awaited<ReturnType<UnstructuredReader["readForm"]>>>();

  for (const form of formsOf(pack)) {
    for (const party of PARTIES) {
      const record = pack.signatures.find((s) => s.form === form && s.party === party);
      if (record?.signed) continue;
      if (record && record.source === "e-sign" && !record.signed) {
        problems.push({ result: "fix", text: `${party} (${form}) not signed` });
        continue;
      }
      const scan = pack.scans?.find((s) => s.form === form);
      if (!scan) {
        problems.push({ result: "fix", text: `${party} (${form}) not signed` });
        continue;
      }
      if (!scans.has(form)) scans.set(form, await deps.reader.readForm(scan));
      const reading = scans.get(form)!;
      if (isUnreadable(reading)) {
        problems.push({ result: "check", text: `${party} (${form}): ${reading.unreadable}` });
        continue;
      }
      const hit = reading.signatures.find((s) => s.party === party);
      if (!hit || hit.confidence < READ_CONFIDENCE) {
        problems.push({ result: "check", text: `${party} (${form}) signature could not be read confidently` });
      } else if (!hit.signed) {
        problems.push({ result: "fix", text: `${party} (${form}) not signed` });
      }
    }
  }

  const result = problems.length ? worst(problems.map((p) => p.result)) : "pass";
  const finding = problems.length
    ? problems.map((p) => p.text).join("; ")
    : `Signed: ${formsOf(pack).join(" and ")} form${pack.hasBattery ? "s" : ""}, all four parties`;
  return { key: "signatures", rule, result, finding };
}

/** 2. Each signature is dated on or after the install, within 12 months. */
export async function ruleDates(pack: CompiledStcPack, deps: RuleDeps): Promise<StcCheck> {
  const rule = "Dates on both forms, on or after the install and within 12 months";
  if (!pack.installDate) return { key: "dates", rule, result: "fix", finding: "No installation date" };
  const install = pack.installDate.slice(0, 10);
  const limit = addDays(install, 365);
  const problems: { result: StcResult; text: string }[] = [];
  const scans = new Map<FormKind, Awaited<ReturnType<UnstructuredReader["readForm"]>>>();

  for (const form of formsOf(pack)) {
    for (const party of PARTIES) {
      const record = pack.signatures.find((s) => s.form === form && s.party === party && s.signed);
      let signedOn = record?.signedOn ?? null;
      let confident = true;
      if (!record?.signed) {
        const scan = pack.scans?.find((s) => s.form === form);
        if (!scan) continue;
        if (!scans.has(form)) scans.set(form, await deps.reader.readForm(scan));
        const reading = scans.get(form)!;
        if (isUnreadable(reading)) {
          problems.push({ result: "check", text: `${party} (${form}) date could not be read` });
          continue;
        }
        const hit = reading.signatures.find((s) => s.party === party);
        if (!hit || hit.confidence < READ_CONFIDENCE) {
          problems.push({ result: "check", text: `${party} (${form}) date could not be read confidently` });
          continue;
        }
        signedOn = hit.signedOn;
        confident = hit.confidence >= READ_CONFIDENCE;
      }
      if (!signedOn) {
        problems.push({ result: confident ? "fix" : "check", text: `${party} (${form}) has no date` });
        continue;
      }
      const day = signedOn.slice(0, 10);
      if (day < install) problems.push({ result: "fix", text: `${party} (${form}) is dated ${day}, before the installation` });
      else if (day > limit) problems.push({ result: "fix", text: `${party} (${form}) is dated ${day}, more than 12 months after the installation` });
    }
  }

  const result = problems.length ? worst(problems.map((p) => p.result)) : "pass";
  return { key: "dates", rule, result, finding: problems.length ? problems.map((p) => p.text).join("; ") : `Dates fall between ${install} and ${limit}` };
}

/** 3. Panel count × watts equals the rated output on the form. */
export function ruleSystemSize(pack: CompiledStcPack): StcCheck {
  const rule = "Panel count × watts equals the rated output";
  if (pack.panelCount == null || pack.panelWatts == null || pack.statedKw == null) {
    return { key: "system_size", rule, result: "check", finding: "Panel count, wattage or rated output was not on the pack" };
  }
  const kw = Math.round(pack.panelCount * pack.panelWatts) / 1000;
  const ok = Math.abs(kw - pack.statedKw) < 0.02;
  return {
    key: "system_size",
    rule,
    result: ok ? "pass" : "fix",
    finding: `${pack.panelCount} × ${pack.panelWatts} W = ${kw} kW; the form says ${pack.statedKw} kW`,
  };
}

/** 4. Solar STCs from zone, deeming period and kW. */
export function ruleSolarStcs(pack: CompiledStcPack): StcCheck {
  const rule = "Solar STCs match zone × deeming period × kW";
  const kw = pack.statedKw ?? arrayKw(pack);
  const { zone, from, stated } = decidedZone(pack);
  if (kw == null || !pack.installDate || zone == null || pack.solarStcsClaimed == null) {
    return { key: "solar_stcs", rule, result: "check", finding: "Size, install date, postcode zone or claimed solar STCs are missing" };
  }
  const expected = expectedSolar(kw, zone, pack.installDate);
  const zoneNote = from === "postcode" ? `postcode ${pack.postcode} is zone ${zone}` : `form zone ${zone}`;
  const mismatch = stated != null && from === "postcode" && stated !== zone;
  if (expected.count !== pack.solarStcsClaimed) {
    if (mismatch && stated) {
      const byForm = expectedSolar(kw, stated, pack.installDate);
      if (byForm.count === pack.solarStcsClaimed) {
        return { key: "solar_stcs", rule, result: "check", finding: `Count ${pack.solarStcsClaimed} matches the form's zone ${stated}, not the postcode table (zone ${zone} → ${expected.count})` };
      }
    }
    return {
      key: "solar_stcs",
      rule,
      result: "fix",
      finding: `${kw} kW × ${expected.rating} × ${expected.years} years = ${expected.count} (${zoneNote}); the form claims ${pack.solarStcsClaimed}`,
    };
  }
  if (mismatch) {
    return { key: "solar_stcs", rule, result: "check", finding: `Count ${expected.count} matches ${zoneNote}, and the form says zone ${stated}` };
  }
  return { key: "solar_stcs", rule, result: "pass", finding: `${expected.count} solar STCs (${kw} kW × ${expected.rating} × ${expected.years} years, ${zoneNote})` };
}

/** 5. Battery STCs from the deeming schedule, or not applicable. */
export function ruleBatteryStcs(pack: CompiledStcPack): StcCheck {
  const rule = "Battery STCs match the deeming schedule";
  if (!pack.hasBattery) return { key: "battery_stcs", rule, result: "pass", finding: "No battery on this job" };
  if (pack.batteryUsableKwh == null || pack.batteryStcsClaimed == null || !pack.installDate) {
    return { key: "battery_stcs", rule, result: "check", finding: "Usable kWh, install date or claimed battery STCs are missing" };
  }
  const expected = expectedBattery(pack.batteryUsableKwh, pack.installDate);
  if (!expected.factor) {
    return { key: "battery_stcs", rule, result: "check", finding: `No battery factor in the schedule for ${pack.installDate.slice(0, 10)}` };
  }
  const ok = expected.count === pack.batteryStcsClaimed;
  return {
    key: "battery_stcs",
    rule,
    result: ok ? "pass" : "fix",
    finding: `${pack.batteryUsableKwh} kWh at factor ${expected.factor} = ${expected.count}; the form claims ${pack.batteryStcsClaimed}`,
  };
}

/** 6. Panel serials are unique, on the bill of materials, scanned, photographed and SPV-checked. */
export function rulePanelSerials(pack: CompiledStcPack, deps: RuleDeps): StcCheck {
  const rule = "Panel serials are SPV-verified and match the photos and the bill of materials";
  const form = serials(pack, "panel", "formSerials");
  const bom = serials(pack, "panel", "bomSerials");
  const scanned = new Set(serials(pack, "panel", "scannedSerials"));
  const photos = new Set(pack.photographedSerials.map((s) => s.trim().toUpperCase()));
  if (pack.panelCount == null && form.length === 0) {
    return { key: "panel_serials", rule, result: "check", finding: "No panel serials were read from the pack" };
  }
  const problems: { result: StcResult; text: string }[] = [];
  if (pack.panelCount != null && form.length !== pack.panelCount) {
    problems.push({ result: "fix", text: `${form.length} serials for ${pack.panelCount} panels` });
  }
  const dupes = form.filter((s, i) => form.indexOf(s) !== i);
  if (dupes.length) problems.push({ result: "fix", text: `duplicated: ${[...new Set(dupes)].join(", ")}` });
  if (!bom.length) problems.push({ result: "check", text: "bill of materials has no panel serials" });
  else {
    const offBom = form.filter((s) => !bom.includes(s));
    const missing = bom.filter((s) => !form.includes(s));
    if (offBom.length) problems.push({ result: "fix", text: `not on the bill of materials: ${offBom.join(", ")}` });
    if (missing.length) problems.push({ result: "fix", text: `on the bill of materials but not on the form: ${missing.join(", ")}` });
  }
  const notScanned = form.filter((s) => !scanned.has(s));
  if (notScanned.length) problems.push({ result: "fix", text: `not scanned: ${notScanned.join(", ")}` });
  const notPhotographed = form.filter((s) => !photos.has(s));
  if (notPhotographed.length) problems.push({ result: "fix", text: `not in a photo: ${notPhotographed.join(", ")}` });
  const rejected = form.filter((s) => deps.spv.verify(s) === "rejected");
  const unknown = form.filter((s) => deps.spv.verify(s) === "unknown");
  if (rejected.length) problems.push({ result: "fix", text: `SPV rejected: ${rejected.join(", ")}` });
  if (unknown.length) problems.push({ result: "check", text: `${unknown.length} serial${unknown.length === 1 ? "" : "s"} not in the SPV registry` });
  const result = problems.length ? worst(problems.map((p) => p.result)) : "pass";
  return {
    key: "panel_serials",
    rule,
    result,
    finding: problems.length ? problems.map((p) => p.text).join("; ") : `${form.length} panel serials verified, photographed and on the bill of materials`,
  };
}

/** 7. Battery and inverter serials match the bill of materials, the scan and a label photo. */
export function ruleEquipmentSerials(pack: CompiledStcPack): StcCheck {
  const rule = "Battery and inverter serials match the label photos and the bill of materials";
  const kinds: EquipmentKind[] = pack.hasBattery ? ["inverter", "battery"] : ["inverter"];
  const problems: { result: StcResult; text: string }[] = [];
  const photos = new Set(pack.photographedSerials.map((s) => s.trim().toUpperCase()));
  for (const kind of kinds) {
    const form = serials(pack, kind, "formSerials");
    const bom = serials(pack, kind, "bomSerials");
    const scanned = serials(pack, kind, "scannedSerials");
    if (!form.length) {
      problems.push({ result: "fix", text: `no ${kind} serial on the form` });
      continue;
    }
    if (!bom.length) problems.push({ result: "check", text: `bill of materials has no ${kind} serial` });
    else if (form.some((s) => !bom.includes(s)) || bom.some((s) => !form.includes(s))) {
      problems.push({ result: "fix", text: `${kind} serial does not match the bill of materials` });
    }
    if (form.some((s) => !scanned.includes(s))) problems.push({ result: "fix", text: `${kind} serial was not scanned` });
    if (form.some((s) => !photos.has(s))) problems.push({ result: "fix", text: `no label photo for ${form.join(", ")}` });
  }
  const result = problems.length ? worst(problems.map((p) => p.result)) : "pass";
  const nInv = serials(pack, "inverter", "formSerials").length;
  const nBat = serials(pack, "battery", "formSerials").length;
  return {
    key: "equipment_serials",
    rule,
    result,
    finding: problems.length ? problems.map((p) => p.text).join("; ") : `${nBat} battery, ${nInv} inverter serial${nInv === 1 ? "" : "s"} matched`,
  };
}

/** 8. A geotagged photo at the address on the install day. */
export async function ruleGeotag(pack: CompiledStcPack, deps: RuleDeps): Promise<StcCheck> {
  const rule = "Geotagged photo at the address on the install date";
  let geotag = pack.geotag;
  if (!geotag) {
    const photo = pack.photos?.[0];
    if (!photo) return { key: "geotag", rule, result: "fix", finding: "No geotagged site photo" };
    const reading = await deps.reader.readPhoto(photo);
    if (isUnreadable(reading)) return { key: "geotag", rule, result: "check", finding: reading.unreadable };
    if (!reading.geotag || reading.geotag.confidence < READ_CONFIDENCE) {
      return { key: "geotag", rule, result: reading.geotag ? "check" : "fix", finding: reading.geotag ? "Geotag on the photo could not be read confidently" : "Photo has no geotag" };
    }
    geotag = { distanceM: reading.geotag.distanceM, takenOn: reading.geotag.takenOn };
  }
  const onDay = pack.installDate ? geotag.takenOn.slice(0, 10) === pack.installDate.slice(0, 10) : false;
  const near = geotag.distanceM <= 100;
  let result: StcResult = "pass";
  if (geotag.distanceM > 1000) result = "fix";
  else if (!near || !onDay) result = "check";
  const where = `${Math.round(geotag.distanceM)} m from the address`;
  const when = onDay ? "on the install date" : pack.installDate ? "not taken on the install date" : "install date unknown";
  return { key: "geotag", rule, result, finding: result === "pass" ? `${where}, ${when}` : `${where}, ${when}` };
}

/** 9. Installer and designer accreditation covers the install date, and a licence is present. */
export function ruleAccreditation(pack: CompiledStcPack): StcCheck {
  const rule = "Accreditation covers the install date, and the electrician licence is present";
  const problems: { result: StcResult; text: string }[] = [];
  if (!pack.electricianLicence?.trim()) problems.push({ result: "fix", text: "No electrician licence number" });
  for (const role of ["installer", "designer"] as const) {
    const row = pack.accreditation.find((a) => a.role === role);
    if (!row) {
      problems.push({ result: "check", text: `${role} accreditation is not on file` });
      continue;
    }
    if (!row.number?.trim()) problems.push({ result: "fix", text: `${role} accreditation has no number` });
    if (!row.expiresOn) problems.push({ result: "check", text: `${role} accreditation has no expiry date` });
    else if (pack.installDate && row.expiresOn < pack.installDate.slice(0, 10)) {
      problems.push({ result: "fix", text: `${role} accreditation expired ${row.expiresOn}, before the installation` });
    }
  }
  const result = problems.length ? worst(problems.map((p) => p.result)) : "pass";
  return { key: "accreditation", rule, result, finding: problems.length ? problems.map((p) => p.text).join("; ") : "Accreditation and licence cover the install date" };
}

/** 10. CEC listing for the equipment, and the inverter ratio inside the limit. */
export function ruleCecAndRatio(pack: CompiledStcPack, deps: RuleDeps): StcCheck {
  const rule = "Equipment is on the CEC list and the inverter ratio is within the limit";
  const problems: { result: StcResult; text: string }[] = [];
  const install = pack.installDate ?? "1970-01-01";
  const models: { kind: EquipmentKind; model: string | null }[] = [
    { kind: "panel", model: pack.panelModel },
    { kind: "inverter", model: pack.inverterModel },
    ...(pack.hasBattery ? [{ kind: "battery" as const, model: pack.batteryModel }] : []),
  ];
  for (const item of models) {
    if (!item.model?.trim()) {
      problems.push({ result: "check", text: `${item.kind} model was not read` });
      continue;
    }
    if (!pack.installDate) {
      problems.push({ result: "check", text: `install date missing, so the ${item.kind} listing could not be checked` });
      continue;
    }
    const hit = deps.cec.lookup(item.kind, item.model, install);
    if (hit.status === "rejected") problems.push({ result: "fix", text: `${item.model} is not CEC approved` });
    else if (hit.status === "ended") problems.push({ result: "fix", text: `${item.model} listing ended ${hit.expiresOn}` });
    else if (hit.status === "not_in_list") problems.push({ result: "check", text: `${item.model} is not in the loaded CEC list` });
    else if (hit.expiresOn && hit.expiresOn <= addDays(install, 60)) {
      problems.push({ result: "check", text: `${item.model} listing ends ${hit.expiresOn}` });
    }
  }
  const kw = pack.statedKw ?? arrayKw(pack);
  const hybrid = pack.hasBattery || pack.inverterKind === "hybrid";
  const limit = ratioLimit(hybrid);
  if (kw == null || pack.inverterKw == null || pack.inverterKw <= 0) {
    problems.push({ result: "check", text: "Inverter size was not read, so the ratio could not be checked" });
  } else {
    const ratio = kw / pack.inverterKw;
    const pct = Math.round(ratio * 100);
    if (ratio > limit + 1e-9) problems.push({ result: "fix", text: `${kw} kW on a ${pack.inverterKw} kW inverter is ${pct}%, over the ${Math.round(limit * 100)}% limit` });
  }
  const result = problems.length ? worst(problems.map((p) => p.result)) : "pass";
  const ratioText =
    kw != null && pack.inverterKw
      ? `${kw} kW on a ${pack.inverterKw} kW inverter (${Math.round((kw / pack.inverterKw) * 100)}%)`
      : "ratio not calculated";
  return { key: "cec_and_ratio", rule, result, finding: problems.length ? problems.map((p) => p.text).join("; ") : `CEC listings current. ${ratioText}` };
}

/** 11. Name, address, phone, email and ABN agree across the job, the forms and the invoice. */
export function ruleContacts(pack: CompiledStcPack, deps: RuleDeps): StcCheck {
  const rule = "Contact details agree across the forms and the invoice";
  const c = pack.contacts;
  const problems: { result: StcResult; text: string }[] = [];
  const pair = (label: string, left: string | null, right: string | null, normalise: (s: string) => string, onDiffer: StcResult) => {
    if (!left || !right) {
      if (left || right) problems.push({ result: "check", text: `${label} is missing on one of the documents` });
      return;
    }
    if (normalise(left) !== normalise(right)) problems.push({ result: onDiffer, text: `${label} differs: "${left}" and "${right}"` });
  };
  pair("Customer name", c.customerName, c.formCustomerName, normName, "fix");
  pair("Address", c.siteAddress, c.formAddress, normAddress, "check");
  pair("Phone", c.customerPhone ?? c.installerPhone, c.formPhone, digits, "check");
  pair("Email", c.customerEmail, c.formEmail, (s) => s.trim().toLowerCase(), "check");
  pair("Installer", c.installerName, c.formInstallerName, normName, "check");
  if (!c.installerAbn?.trim()) problems.push({ result: "check", text: "Installer ABN was not on the pack" });
  else {
    const hit = deps.abn.lookup(c.installerAbn);
    if (hit.status === "unknown") problems.push({ result: "check", text: `ABN ${c.installerAbn} is not in the loaded register` });
    else if (hit.status === "inactive") problems.push({ result: "fix", text: `ABN ${c.installerAbn} (${hit.name}) is not active` });
    else if (c.installerName && normName(c.installerName) !== normName(hit.name)) {
      problems.push({ result: "fix", text: `ABN ${c.installerAbn} is ${hit.name}, not ${c.installerName}` });
    }
  }
  const result = problems.length ? worst(problems.map((p) => p.result)) : "pass";
  return { key: "contacts", rule, result, finding: problems.length ? problems.map((p) => p.text).join("; ") : "Names, address, phone, email and ABN agree" };
}

/** 12. The discount on the form equals the invoice and the certificates × the price table. */
export function ruleDiscount(pack: CompiledStcPack): StcCheck {
  const rule = "STC discount matches the invoice";
  if (pack.discountOnFormCents == null) return { key: "discount", rule, result: "fix", finding: "Discount on the form is blank" };
  if (pack.discountOnInvoiceCents == null) return { key: "discount", rule, result: "check", finding: "No invoice discount to compare" };
  const form = pack.discountOnFormCents;
  const invoice = pack.discountOnInvoiceCents;
  const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
  if (form !== invoice) {
    return { key: "discount", rule, result: "fix", finding: `Form ${money(form)}, invoice ${money(invoice)}` };
  }
  const kw = pack.statedKw ?? arrayKw(pack);
  const { zone } = decidedZone(pack);
  const price = priceFor(pack.installDate);
  if (kw == null || zone == null || !pack.installDate || !price) {
    return { key: "discount", rule, result: "check", finding: `Form and invoice both ${money(form)}; the certificate value could not be recalculated` };
  }
  const solar = pack.solarStcsClaimed ?? expectedSolar(kw, zone, pack.installDate).count;
  const battery = pack.hasBattery && pack.batteryUsableKwh != null ? (pack.batteryStcsClaimed ?? expectedBattery(pack.batteryUsableKwh, pack.installDate).count) : 0;
  const expectedCents = Math.round((solar + battery) * price.dollars * 100);
  if (expectedCents === form) {
    return { key: "discount", rule, result: "pass", finding: `${money(form)} matches the invoice (${solar + battery} STCs at $${price.dollars})` };
  }
  const gap = `Form and invoice ${money(form)}; ${solar + battery} STCs at $${price.dollars} is ${money(expectedCents)}`;
  return { key: "discount", rule, result: price.provisional ? "check" : "fix", finding: price.provisional ? `${gap}. The price table is still a provisional fixture` : gap };
}

export const RULE_KEYS = [
  "signatures",
  "dates",
  "system_size",
  "solar_stcs",
  "battery_stcs",
  "panel_serials",
  "equipment_serials",
  "geotag",
  "accreditation",
  "cec_and_ratio",
  "contacts",
  "discount",
] as const;
