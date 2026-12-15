import { describe, expect, it } from "vitest";
import { analyticsAllowed, auPostcode, beaconPath, clientIpHeader, postcodeBeaconAllowed, postcodeField, publicVisitSkipped, visitBeaconBody, visitReferrer, visitSource } from "./beacon";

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

describe("postcode on the beacon", () => {
  it("accepts exactly four digits and drops anything else", () => {
    expect(auPostcode("2150")).toBe("2150");
    expect(auPostcode(" 2150 ")).toBe("2150");
    expect(auPostcode("215")).toBeNull();
    expect(auPostcode("21500")).toBeNull();
    expect(auPostcode(2150)).toBeNull();
    expect(postcodeField("2150")).toEqual({ postcode: "2150" });
    expect(postcodeField("abc")).toEqual({});
  });
  it("puts a valid postcode in the visit body and omits an invalid one", () => {
    expect(JSON.parse(visitBeaconBody({ path: "/designs", search: "utm_source=google", referrer: "https://news.example/story?token=abc", postcode: "2150" }) ?? "")).toEqual({
      path: "/designs",
      consent: true,
      source: "google",
      referrer: "news.example/story",
      postcode: "2150",
    });
    expect(JSON.parse(visitBeaconBody({ path: "/designs", search: "", referrer: "", postcode: "21" }) ?? "")).toEqual({ path: "/designs", consent: true });
  });
  it("does not send a postcode when the browser opts out, or from a staff portal", () => {
    expect(postcodeBeaconAllowed({ doNotTrack: "1" }, "/designs")).toBe("no");
    expect(postcodeBeaconAllowed({ doNotTrack: null, globalPrivacyControl: true }, "/ready-deals")).toBe("no");
    expect(postcodeBeaconAllowed({ doNotTrack: null }, "/master/signals")).toBe("no");
    expect(postcodeBeaconAllowed({ doNotTrack: null }, "/installers/dashboard")).toBe("no");
    expect(postcodeBeaconAllowed({ doNotTrack: null }, "/customers/project")).toBe("page");
    expect(postcodeBeaconAllowed({ doNotTrack: null }, "/designs")).toBe("visit");
    expect(publicVisitSkipped("/master/signals")).toBe(true);
    expect(publicVisitSkipped("/designs")).toBe(false);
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
