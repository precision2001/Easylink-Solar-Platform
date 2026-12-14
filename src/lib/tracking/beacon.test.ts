import { describe, expect, it } from "vitest";
import { beaconPath, clientIpHeader } from "./beacon";

describe("clientIpHeader", () => {
  it("forwards only the address header the backend hashes", () => {
    expect(clientIpHeader("203.0.113.10")).toEqual({ "x-easylink-client-ip": "203.0.113.10" });
    expect(clientIpHeader("  ")).toEqual({});
    expect(clientIpHeader(null)).toEqual({});
  });
});

describe("beaconPath", () => {
  it("keeps a portal path and drops a query", () => {
    expect(beaconPath("/customers/design?quote=abc")).toBe("/customers/design");
  });
  it("refuses an off-site or parent path", () => {
    expect(beaconPath("https://evil.example/x")).toBeNull();
    expect(beaconPath("/customers/../../etc")).toBeNull();
  });
});
