/** One of the 12 STC pack rules. Fix blocks sending. Check may be accepted by a person. */
export type StcResult = "pass" | "fix" | "check";

export type StcCheck = {
  key: string;
  rule: string;
  result: StcResult;
  finding: string;
};

export type Party = "customer" | "installer" | "designer" | "retailer";
export type FormKind = "solar" | "battery";
export type EquipmentKind = "panel" | "inverter" | "battery";

/** A signature already stored on the job (portal e-sign or a previous read). */
export type SignatureRecord = {
  form: FormKind;
  party: Party;
  signed: boolean;
  /** ISO date (YYYY-MM-DD), or null when the signature has no date. */
  signedOn: string | null;
  name?: string;
  source: "e-sign" | "scan";
};

export type SerialRecord = { kind: EquipmentKind; serial: string };

/**
 * The compiled STC pack: structured job data, plus optional scans and photos
 * the reader may open when a structured field is missing.
 */
export type CompiledStcPack = {
  installDate: string | null;
  postcode: string | null;
  /** Zone printed on the form, when the reader or the job recorded one. */
  statedZone: 1 | 2 | 3 | 4 | null;
  hasBattery: boolean;
  panelCount: number | null;
  panelWatts: number | null;
  statedKw: number | null;
  inverterKw: number | null;
  inverterKind: "string" | "hybrid" | null;
  panelModel: string | null;
  inverterModel: string | null;
  batteryModel: string | null;
  batteryUsableKwh: number | null;
  solarStcsClaimed: number | null;
  batteryStcsClaimed: number | null;
  signatures: SignatureRecord[];
  /** Serials written on the assignment form. */
  formSerials: SerialRecord[];
  /** Serials on the job's bill of materials. */
  bomSerials: SerialRecord[];
  /** Serials scanned on site. */
  scannedSerials: SerialRecord[];
  /** Serials read off photographs. */
  photographedSerials: string[];
  geotag: { distanceM: number; takenOn: string } | null;
  accreditation: {
    role: "installer" | "designer";
    number: string | null;
    /** Null when the expiry was not on the record. */
    expiresOn: string | null;
  }[];
  electricianLicence: string | null;
  contacts: {
    customerName: string | null;
    siteAddress: string | null;
    customerPhone: string | null;
    customerEmail: string | null;
    installerName: string | null;
    installerPhone: string | null;
    installerAbn: string | null;
    formCustomerName: string | null;
    formAddress: string | null;
    formPhone: string | null;
    formEmail: string | null;
    formInstallerName: string | null;
  };
  discountOnFormCents: number | null;
  discountOnInvoiceCents: number | null;
  /** Scanned assignment forms. Present only when the structured signature is missing. */
  scans?: { form: FormKind; ref: string }[];
  /** Site photos the reader can open for a geotag or a serial. */
  photos?: { ref: string; label: string }[];
};

export type Acceptance = {
  ruleKey: string;
  byId: string;
  byName: string;
  at: string;
  note: string;
};

export type StcCheckView = StcCheck & { acceptance?: Acceptance };

export type StcPackReport = {
  checks: StcCheckView[];
  /** True when nothing blocks sending: no Fix, and every Check has been accepted. */
  ready: boolean;
  fix: number;
  /** Checks that still need a person. */
  check: number;
  canSend: boolean;
  blockReason: string | null;
};
