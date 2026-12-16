import { describe, expect, it } from "vitest";
import { postcodeFromAddress, readVisitorPostcode, visitorPostcode, writeVisitorPostcode } from "./postcode";

describe("visitor postcode", () => {
  it("keeps a 4-digit field and a trailing postcode on an address", () => {
    expect(visitorPostcode("2150")).toBe("2150");
    expect(visitorPostcode(" 2000 ")).toBe("2000");
    expect(postcodeFromAddress("12 Smith St, Parramatta NSW 2150")).toBe("2150");
    expect(postcodeFromAddress("1000 George St, Sydney NSW 2000, Australia")).toBe("2000");
    expect(visitorPostcode("10 George Street, Parramatta NSW 2150, Australia")).toBe("2150");
    expect(postcodeFromAddress("Parramatta NSW 2150 Australia")).toBe("2150");
  });
  it("ignores a partial code, a street number that is not trailing, and a list of postcodes", () => {
    expect(visitorPostcode("215")).toBeNull();
    expect(visitorPostcode("21500")).toBeNull();
    expect(postcodeFromAddress("1000 George St")).toBeNull();
    expect(visitorPostcode("2145-2155, 2112")).toBeNull();
    expect(visitorPostcode("10 George Street, Parramatta NSW, Australia")).toBeNull();
  });
});

describe("stored visitor postcode", () => {
  it("round-trips beside the visitor id and expires after a year", () => {
    const bag = new Map<string, string>();
    const storage = {
      getItem: (key: string) => bag.get(key) ?? null,
      setItem: (key: string, value: string) => {
        bag.set(key, value);
      },
    };
    const now = Date.parse("2026-12-15T00:00:00Z");
    writeVisitorPostcode(storage, "2150", now);
    expect(readVisitorPostcode(storage, now)).toBe("2150");
    expect(readVisitorPostcode(storage, now + 366 * 24 * 60 * 60 * 1000)).toBeNull();
  });
  it("ignores a broken value", () => {
    expect(readVisitorPostcode({ getItem: () => "not-json" })).toBeNull();
    expect(readVisitorPostcode(null)).toBeNull();
  });
});
