import { describe, expect, it } from "vitest";
import { analyticsAllowed, beaconPath, clientIpHeader, postcodeFromAddress, typedAuPostcode, visitPayload, visitReferrer, visitSource } from "./beacon";

describe("clientIpHeader", () => {
  it("forwards only the address header the backend hashes", () => {
    expect(clientIpHeader("203.0.113.10")).toEqual({ "x-easylink-client-ip": "203.0.113.10" });
    expect(clientIpHeader("  ")).toEqual({});
    expect(clientIpHeader(null)).toEqual({});
  });
});

describe("visit fields", () => {
  it("keeps a utm source and drops the rest of the query", () => {
    expect(visitSource("utm_source=google&utm_campaign=nsw")).toBe("google");
    expect(visitSource("q=secret")).toBeNull();
  });
  it("keeps the previous host and path, not the query", () => {
    expect(visitReferrer("https://news.example/story?token=abc")).toBe("news.example/story");
    expect(visitReferrer("not a url")).toBeNull();
  });
  it("follows Do Not Track and Global Privacy Control", () => {
    expect(analyticsAllowed({ doNotTrack: "1" })).toBe(false);
    expect(analyticsAllowed({ doNotTrack: null, globalPrivacyControl: true })).toBe(false);
    expect(analyticsAllowed({ doNotTrack: null })).toBe(true);
  });
});

describe("typed postcode", () => {
  it("keeps a 4-digit postcode and drops anything else", () => {
    expect(typedAuPostcode("2150")).toBe("2150");
    expect(typedAuPostcode(" 2000 ")).toBe("2000");
    expect(typedAuPostcode("215")).toBeNull();
    expect(typedAuPostcode("21500")).toBeNull();
    expect(typedAuPostcode("203.0.113.10")).toBeNull();
    expect(typedAuPostcode("2150 Smith St")).toBeNull();
  });
  it("reads a trailing postcode from an address", () => {
    expect(postcodeFromAddress("12 Smith St, Parramatta NSW 2150")).toBe("2150");
    expect(postcodeFromAddress("123 George St, Sydney NSW 2000, Australia")).toBe("2000");
    expect(postcodeFromAddress("1234 Smith St")).toBeNull();
    expect(postcodeFromAddress("2150 Smith Street, Sydney")).toBeNull();
    expect(postcodeFromAddress("")).toBeNull();
  });
  it("puts only a valid postcode on the visit body", () => {
    expect(visitPayload({ path: "/designs", search: "utm_source=google", referrer: "https://news.example/story?token=abc", postcode: "2150" })).toEqual({
      path: "/designs",
      consent: true,
      source: "google",
      referrer: "news.example/story",
      postcode: "2150",
    });
    expect(visitPayload({ path: "/designs", search: "", referrer: "", postcode: "203.0.113.10" })).toEqual({ path: "/designs", consent: true });
    expect(visitPayload({ path: "/quote", search: "", referrer: "" })).not.toHaveProperty("postcode");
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
