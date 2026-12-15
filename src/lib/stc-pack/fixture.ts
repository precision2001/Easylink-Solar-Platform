import type { CompiledStcPack, Party, SignatureRecord } from "./types";

const PARTIES: Party[] = ["customer", "installer", "designer", "retailer"];

function signed(form: "solar" | "battery", on: string): SignatureRecord[] {
  return PARTIES.map((party) => ({ form, party, signed: true, signedOn: on, name: party, source: "e-sign" as const }));
}

const panelSerials = Array.from({ length: 38 }, (_, i) => `P${i}`);

/**
 * A complete January 2026 pack that passes all 12 rules.
 * 38 × 510 W = 19.38 kW, zone 3, 5 deeming years → 133 solar STCs.
 * 39 kWh battery before the May 2026 tiers, factor 8.4 → 327 battery STCs.
 * Discount = 460 × $38.
 */
export function passingPack(): CompiledStcPack {
  const serial = (kind: "panel" | "inverter" | "battery", list: string[]) => list.map((s) => ({ kind, serial: s }));
  return {
    installDate: "2026-01-25",
    postcode: "2154",
    statedZone: 3,
    hasBattery: true,
    panelCount: 38,
    panelWatts: 510,
    statedKw: 19.38,
    inverterKw: 15,
    inverterKind: "hybrid",
    panelModel: "Jinko JKM510N-54HL4R-B",
    inverterModel: "Sungrow SG15RT",
    batteryModel: "Sungrow SBR096",
    batteryUsableKwh: 39,
    solarStcsClaimed: 133,
    batteryStcsClaimed: 327,
    signatures: [...signed("solar", "2026-01-25"), ...signed("battery", "2026-01-25")],
    formSerials: [...serial("panel", panelSerials), ...serial("inverter", ["I1"]), ...serial("battery", ["B1"])],
    bomSerials: [...serial("panel", panelSerials), ...serial("inverter", ["I1"]), ...serial("battery", ["B1"])],
    scannedSerials: [...serial("panel", panelSerials), ...serial("inverter", ["I1"]), ...serial("battery", ["B1"])],
    photographedSerials: [...panelSerials, "I1", "B1"],
    geotag: { distanceM: 12, takenOn: "2026-01-25" },
    accreditation: [
      { role: "installer", number: "SAA-100", expiresOn: "2027-01-01" },
      { role: "designer", number: "SAA-200", expiresOn: "2027-01-01" },
    ],
    electricianLicence: "EL-44521",
    contacts: {
      customerName: "Alex Morgan",
      siteAddress: "7 Gum Tree Road, Castle Hill NSW 2154",
      customerPhone: "0412000111",
      customerEmail: "alex@example.com",
      installerName: "EasyLink Plus Pty Ltd",
      installerPhone: "0291638128",
      installerAbn: "14 699 805 000",
      formCustomerName: "Alex Morgan",
      formAddress: "7 Gum Tree Rd, Castle Hill NSW 2154",
      formPhone: "+61 412 000 111",
      formEmail: "Alex@Example.com",
      formInstallerName: "EasyLink Plus Pty Ltd",
    },
    discountOnFormCents: 460 * 38 * 100,
    discountOnInvoiceCents: 460 * 38 * 100,
  };
}

/** The same January pack with the four solar-form signatures missing. */
export function januaryPackMissingSignatures(): CompiledStcPack {
  const pack = passingPack();
  pack.signatures = pack.signatures.map((s) => (s.form === "solar" ? { ...s, signed: false, signedOn: null } : s));
  return pack;
}
