import { describe, expect, it } from "vitest";
import { analyticsAllowed, beaconPath, clientIpHeader, visitReferrer, visitSource } from "./beacon";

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

describe("beaconPath", () => {
  it("keeps a portal path and drops a query", () => {
    expect(beaconPath("/customers/design?quote=abc")).toBe("/customers/design");
  });
  it("refuses an off-site or parent path", () => {
    expect(beaconPath("https://evil.example/x")).toBeNull();
    expect(beaconPath("/customers/../../etc")).toBeNull();
  });
});
