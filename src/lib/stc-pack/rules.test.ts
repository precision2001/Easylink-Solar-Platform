import { describe, expect, it } from "vitest";
import { acceptCheck, checkStcPack } from "./engine";
import { januaryPackMissingSignatures, passingPack } from "./fixture";
import { unreadReader, type FormReading, type PhotoReading, type UnstructuredReader } from "./reader";
import {
  ruleAccreditation,
  ruleBatteryStcs,
  ruleCecAndRatio,
  ruleContacts,
  ruleDates,
  ruleDiscount,
  ruleEquipmentSerials,
  ruleGeotag,
  rulePanelSerials,
  ruleSignatures,
  ruleSolarStcs,
  ruleSystemSize,
} from "./rules";
import { priceFor, zoneForPostcode } from "./tables";
import type { CompiledStcPack } from "./types";
import { defaultAbn, defaultCec, defaultSpv } from "./adapters";

const deps = { reader: unreadReader, spv: defaultSpv, cec: defaultCec, abn: defaultAbn };

function reader(form: FormReading, photo: PhotoReading = { unreadable: "no photo" }): UnstructuredReader {
  return { async readForm() { return form; }, async readPhoto() { return photo; } };
}

describe("postcode zone table", () => {
  it("maps the fixture bands", () => {
    expect(zoneForPostcode("0800")).toBe(1);
    expect(zoneForPostcode("4800")).toBe(2);
    expect(zoneForPostcode("2154")).toBe(3);
    expect(zoneForPostcode("3000")).toBe(4);
    expect(zoneForPostcode("7000")).toBe(4);
    expect(zoneForPostcode("0000")).toBeNull();
  });
});

describe("signatures", () => {
  it("passes when every party signed both forms", async () => {
    expect((await ruleSignatures(passingPack(), deps)).result).toBe("pass");
  });
  it("asks a person when the scan cannot be read", async () => {
    const pack = passingPack();
    pack.signatures = pack.signatures.filter((s) => !(s.form === "solar" && s.party === "customer"));
    pack.scans = [{ form: "solar", ref: "page-2" }];
    const result = await ruleSignatures(pack, { ...deps, reader: reader({ unreadable: "blurred" }) });
    expect(result.result).toBe("check");
  });
  it("fixes a form the e-sign record says is unsigned", async () => {
    const result = await ruleSignatures(januaryPackMissingSignatures(), deps);
    expect(result.result).toBe("fix");
    expect(result.finding).toContain("customer (solar)");
    expect(result.finding).toContain("installer (solar)");
    expect(result.finding).toContain("designer (solar)");
    expect(result.finding).toContain("retailer (solar)");
  });
});

describe("dates", () => {
  it("passes when every signature is dated on the install day", async () => {
    expect((await ruleDates(passingPack(), deps)).result).toBe("pass");
  });
  it("asks a person when a scanned date cannot be read", async () => {
    const pack = passingPack();
    pack.signatures = pack.signatures.filter((s) => !(s.form === "solar" && s.party === "retailer"));
    pack.scans = [{ form: "solar", ref: "page-3" }];
    const result = await ruleDates(pack, { ...deps, reader: reader({ unreadable: "date smeared" }) });
    expect(result.result).toBe("check");
  });
  it("fixes a signature dated before the installation", async () => {
    const pack = passingPack();
    const row = pack.signatures.find((s) => s.form === "solar" && s.party === "customer")!;
    row.signedOn = "2026-01-01";
    expect((await ruleDates(pack, deps)).result).toBe("fix");
  });
});

describe("system size", () => {
  it("passes when panels × watts equal the stated kilowatts", () => {
    expect(ruleSystemSize(passingPack()).result).toBe("pass");
  });
  it("asks a person when the wattage was not read", () => {
    const pack = passingPack();
    pack.panelWatts = null;
    expect(ruleSystemSize(pack).result).toBe("check");
  });
  it("fixes a stated size that does not match the panels", () => {
    const pack = passingPack();
    pack.statedKw = 20;
    expect(ruleSystemSize(pack).result).toBe("fix");
  });
});

describe("solar STCs", () => {
  it("passes the zone 3, 2026 deeming calculation", () => {
    const result = ruleSolarStcs(passingPack());
    expect(result.result).toBe("pass");
    expect(result.finding).toContain("133");
  });
  it("asks a person when the postcode is not in the zone table", () => {
    const pack = passingPack();
    pack.postcode = "0000";
    pack.statedZone = null;
    expect(ruleSolarStcs(pack).result).toBe("check");
  });
  it("fixes a claimed count that is not the calculated count", () => {
    const pack = passingPack();
    pack.solarStcsClaimed = 100;
    expect(ruleSolarStcs(pack).result).toBe("fix");
  });
});

describe("battery STCs", () => {
  it("passes the pre-tier January 2026 factor", () => {
    const result = ruleBatteryStcs(passingPack());
    expect(result.result).toBe("pass");
    expect(result.finding).toContain("327");
  });
  it("asks a person when the usable capacity was not read", () => {
    const pack = passingPack();
    pack.batteryUsableKwh = null;
    expect(ruleBatteryStcs(pack).result).toBe("check");
  });
  it("fixes a claimed battery count that does not match the schedule", () => {
    const pack = passingPack();
    pack.batteryStcsClaimed = 10;
    expect(ruleBatteryStcs(pack).result).toBe("fix");
  });
});

describe("panel serials", () => {
  it("passes when every serial is verified, photographed and on the bill of materials", () => {
    expect(rulePanelSerials(passingPack(), deps).result).toBe("pass");
  });
  it("asks a person when a serial is not in the SPV registry", () => {
    const pack = swapPanel(passingPack(), "P0", "UNKNOWN1");
    expect(rulePanelSerials(pack, deps).result).toBe("check");
  });
  it("fixes a serial the SPV registry rejected", () => {
    const pack = swapPanel(passingPack(), "P0", "REJECT1");
    expect(rulePanelSerials(pack, deps).result).toBe("fix");
  });
});

describe("battery and inverter serials", () => {
  it("passes when both serials match the bill of materials and a photo", () => {
    expect(ruleEquipmentSerials(passingPack()).result).toBe("pass");
  });
  it("asks a person when the bill of materials has no inverter serial", () => {
    const pack = passingPack();
    pack.bomSerials = pack.bomSerials.filter((s) => s.kind !== "inverter");
    expect(ruleEquipmentSerials(pack).result).toBe("check");
  });
  it("fixes a missing inverter serial", () => {
    const pack = passingPack();
    pack.formSerials = pack.formSerials.filter((s) => s.kind !== "inverter");
    expect(ruleEquipmentSerials(pack).result).toBe("fix");
  });
});

describe("geotag", () => {
  it("passes a photo within 100 m on the install day", async () => {
    expect((await ruleGeotag(passingPack(), deps)).result).toBe("pass");
  });
  it("asks a person when the photo is nearby but not on the install day", async () => {
    const pack = passingPack();
    pack.geotag = { distanceM: 40, takenOn: "2026-01-26" };
    expect((await ruleGeotag(pack, deps)).result).toBe("check");
  });
  it("fixes a photo with no geotag and no other photo to read", async () => {
    const pack = passingPack();
    pack.geotag = null;
    expect((await ruleGeotag(pack, deps)).result).toBe("fix");
  });
});

describe("accreditation", () => {
  it("passes when both accreditations cover the install and a licence is present", () => {
    expect(ruleAccreditation(passingPack()).result).toBe("pass");
  });
  it("asks a person when the designer accreditation is not on file", () => {
    const pack = passingPack();
    pack.accreditation = pack.accreditation.filter((a) => a.role !== "designer");
    expect(ruleAccreditation(pack).result).toBe("check");
  });
  it("fixes an accreditation that expired before the installation", () => {
    const pack = passingPack();
    pack.accreditation[0]!.expiresOn = "2025-12-01";
    expect(ruleAccreditation(pack).result).toBe("fix");
  });
});

describe("CEC list and inverter ratio", () => {
  it("passes listed products inside the hybrid ratio", () => {
    expect(ruleCecAndRatio(passingPack(), deps).result).toBe("pass");
  });
  it("asks a person when the panel is not in the loaded CEC list", () => {
    const pack = passingPack();
    pack.panelModel = "Brand new panel 500W";
    expect(ruleCecAndRatio(pack, deps).result).toBe("check");
  });
  it("fixes an inverter the list marks as not approved", () => {
    const pack = passingPack();
    pack.inverterModel = "Unapproved inverter 5kW";
    expect(ruleCecAndRatio(pack, deps).result).toBe("fix");
  });
});

describe("contact details", () => {
  it("passes matching details, treating Road and Rd as the same address", () => {
    expect(ruleContacts(passingPack(), deps).result).toBe("pass");
  });
  it("asks a person when the phone numbers differ", () => {
    const pack = passingPack();
    pack.contacts.formPhone = "0499999999";
    expect(ruleContacts(pack, deps).result).toBe("check");
  });
  it("fixes an inactive ABN", () => {
    const pack = passingPack();
    pack.contacts.installerAbn = "11 111 111 111";
    expect(ruleContacts(pack, deps).result).toBe("fix");
  });
});

describe("STC price table", () => {
  it("resolves a 2027-01-15 install to $39.47 non-provisional", () => {
    expect(priceFor("2027-01-15")).toEqual({ dollars: 39.47, provisional: false });
  });
  it("still uses the $38 provisional fixture on 2026-12-31", () => {
    expect(priceFor("2026-12-31")).toEqual({ dollars: 38, provisional: true });
  });
  it("keeps cents exact for 40 STCs at $39.47", () => {
    expect(Math.round(40 * 39.47 * 100)).toBe(157880);
  });
});

describe("discount", () => {
  it("passes when the form, the invoice and the price table agree", () => {
    expect(ruleDiscount(passingPack()).result).toBe("pass");
  });
  it("asks a person when the form matches the invoice but not the provisional price", () => {
    const pack = passingPack();
    pack.discountOnFormCents = 100;
    pack.discountOnInvoiceCents = 100;
    expect(ruleDiscount(pack).result).toBe("check");
  });
  it("fixes a blank discount", () => {
    const pack = passingPack();
    pack.discountOnFormCents = null;
    expect(ruleDiscount(pack).result).toBe("fix");
  });
  it("passes a 2027 install whose discount matches $39.47", () => {
    const pack = packOn("2027-01-15", 39.47);
    const result = ruleDiscount(pack);
    expect(result.result).toBe("pass");
    expect(result.finding).toContain("$39.47");
  });
  it("passes 40 STCs at $39.47 as $1578.80 exactly", () => {
    const pack = packOn("2027-01-15", 39.47);
    pack.hasBattery = false;
    pack.solarStcsClaimed = 40;
    pack.batteryStcsClaimed = 0;
    pack.discountOnFormCents = 157880;
    pack.discountOnInvoiceCents = 157880;
    const result = ruleDiscount(pack);
    expect(result.result).toBe("pass");
    expect(result.finding).toContain("$1578.80");
  });
  it("fixes a 2027 discount that does not match the owner-set price", () => {
    const pack = packOn("2027-01-15", 39.47);
    pack.discountOnFormCents = 100;
    pack.discountOnInvoiceCents = 100;
    expect(ruleDiscount(pack).result).toBe("fix");
  });
  it("still uses the $38 provisional price for a 2026-12-31 install", () => {
    const pack = packOn("2026-12-31", 38);
    expect(ruleDiscount(pack).result).toBe("pass");
    pack.discountOnFormCents = 100;
    pack.discountOnInvoiceCents = 100;
    expect(ruleDiscount(pack).result).toBe("check");
  });
});

describe("compiled pack", () => {
  it("passes a complete fixture pack and allows sending", async () => {
    const report = await checkStcPack(passingPack());
    expect(report.checks).toHaveLength(12);
    expect(report.checks.every((c) => c.result === "pass")).toBe(true);
    expect(report.canSend).toBe(true);
    expect(report.blockReason).toBeNull();
  });

  it("blocks sending when four signatures are missing", async () => {
    const report = await checkStcPack(januaryPackMissingSignatures());
    const signatures = report.checks.find((c) => c.key === "signatures");
    expect(signatures?.result).toBe("fix");
    expect(signatures?.finding).toContain("customer (solar)");
    expect(signatures?.finding).toContain("retailer (solar)");
    expect(report.canSend).toBe(false);
    expect(report.fix).toBeGreaterThan(0);
    const accepted = acceptCheck(report, { ruleKey: "signatures", byId: "u1", byName: "Ops", at: "2026-01-26T00:00:00.000Z", note: "They signed on paper" });
    expect(accepted.ok).toBe(false);
  });

  it("lets a person accept a Check, and logs who and when", async () => {
    const pack = passingPack();
    pack.contacts.formPhone = "0499999999";
    const report = await checkStcPack(pack);
    expect(report.checks.find((c) => c.key === "contacts")?.result).toBe("check");
    expect(report.canSend).toBe(false);
    const accepted = acceptCheck(report, {
      ruleKey: "contacts",
      byId: "user-1",
      byName: "Sam Lee",
      at: "2026-01-26T01:02:03.000Z",
      note: "Same person, new mobile",
    });
    expect(accepted.ok).toBe(true);
    if (!accepted.ok) return;
    const row = accepted.report.checks.find((c) => c.key === "contacts");
    expect(row?.acceptance?.byName).toBe("Sam Lee");
    expect(row?.acceptance?.at).toBe("2026-01-26T01:02:03.000Z");
    expect(accepted.report.canSend).toBe(true);
  });

  it("trusts a confident read of a scanned form", async () => {
    const pack = passingPack();
    pack.signatures = pack.signatures.filter((s) => s.form !== "solar");
    pack.scans = [{ form: "solar", ref: "scan-solar" }];
    const reading: FormReading = {
      signatures: ["customer", "installer", "designer", "retailer"].map((party) => ({
        party: party as "customer",
        signed: true,
        signedOn: "2026-01-25",
        confidence: 0.95,
      })),
    };
    const report = await checkStcPack(pack, { reader: reader(reading) });
    expect(report.checks.find((c) => c.key === "signatures")?.result).toBe("pass");
  });
});

function packOn(installDate: string, dollars: number): CompiledStcPack {
  const pack = passingPack();
  pack.installDate = installDate;
  const stcs = (pack.solarStcsClaimed ?? 0) + (pack.batteryStcsClaimed ?? 0);
  const cents = Math.round(stcs * dollars * 100);
  pack.discountOnFormCents = cents;
  pack.discountOnInvoiceCents = cents;
  return pack;
}

function swapPanel(pack: CompiledStcPack, from: string, to: string): CompiledStcPack {
  const swap = (list: { kind: string; serial: string }[]) => list.map((s) => (s.kind === "panel" && s.serial === from ? { ...s, serial: to } : s));
  pack.formSerials = swap(pack.formSerials) as CompiledStcPack["formSerials"];
  pack.bomSerials = swap(pack.bomSerials) as CompiledStcPack["bomSerials"];
  pack.scannedSerials = swap(pack.scannedSerials) as CompiledStcPack["scannedSerials"];
  pack.photographedSerials = pack.photographedSerials.map((s) => (s === from ? to : s));
  return pack;
}
