import { describe, expect, it } from "vitest";
import { signalPostcodeLabel } from "./signal-postcode";

describe("signalPostcodeLabel", () => {
  it("shows a typed postcode as the digits", () => {
    expect(signalPostcodeLabel("2150", "typed")).toEqual({ text: "2150", approximate: false });
  });
  it("marks an IP postcode as approximate", () => {
    expect(signalPostcodeLabel("2000", "ip")).toEqual({ text: "~2000", approximate: true });
  });
  it("shows a postcode with no source plainly", () => {
    expect(signalPostcodeLabel("2154", null)).toEqual({ text: "2154", approximate: false });
  });
  it("omits a missing or invalid postcode", () => {
    expect(signalPostcodeLabel(null, "ip")).toBeNull();
    expect(signalPostcodeLabel("20", "typed")).toBeNull();
  });
});
