import { describe, expect, it } from "vitest";
import { buildConnectPayload, knownMaker, validateConnect, type ConnectForm } from "./connect-request";

const form = (p: Partial<ConnectForm> = {}): ConnectForm => ({
  plugged: { inverter: true, battery: false, vpp: false }, inverterMaker: "Fox ESS", inverterModel: "H3-10", batteryMaker: "", batteryModel: "", keepBack: 30, watchAlerts: true,
  shareReadings: true, firstName: "Ana", lastName: "Lee", phone: "0412 345 678", email: "a@b.co", address: "", ...p,
});

describe("connect request", () => {
  it("needs something plugged in, its maker, and a yes to sharing readings", () => {
    expect(validateConnect(form())).toEqual({});
    expect(validateConnect(form({ plugged: { inverter: false, battery: false, vpp: false } })).plugged).toBeTruthy();
    expect(validateConnect(form({ plugged: { inverter: false, battery: true, vpp: false } })).batteryMaker).toBeTruthy();
    expect(validateConnect(form({ shareReadings: false })).shareReadings).toBeTruthy();
  });
  it("only mentions what was plugged in, and never implies control of the battery", () => {
    expect(buildConnectPayload(form()).message).not.toMatch(/Battery:|VPP/);
    const vpp = buildConnectPayload(form({ plugged: { inverter: true, battery: true, vpp: true }, batteryMaker: "Tesla" })).message;
    expect(vpp).toContain("Keep at least 30%");
    expect(vpp).toContain("NOT agreed to anyone controlling the battery");
  });
  it("knows makers from product names", () => {
    expect(knownMaker("inverter", "FOXESS 9.9 kW hybrid")).toBe("Fox ESS");
    expect(knownMaker("battery", "Mystery")).toBe("");
  });
});
