import { describe, expect, it } from "vitest";
import { beaconPath } from "./beacon";

describe("beaconPath", () => {
  it("keeps a portal path and drops a query", () => {
    expect(beaconPath("/customers/design?quote=abc")).toBe("/customers/design");
  });
  it("refuses an off-site or parent path", () => {
    expect(beaconPath("https://evil.example/x")).toBeNull();
    expect(beaconPath("/customers/../../etc")).toBeNull();
  });
});
