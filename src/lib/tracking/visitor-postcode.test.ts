import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readVisitorPostcode, rememberVisitorPostcode } from "./visitor-postcode";

function installBrowser(opts?: { dnt?: string | null; gpc?: boolean; path?: string }) {
  const data = new Map<string, string>();
  const sendBeacon = vi.fn<(url: string, body: Blob) => boolean>(() => true);
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    },
    location: { pathname: opts?.path ?? "/designs", search: "?utm_source=google" },
  });
  vi.stubGlobal("navigator", {
    sendBeacon,
    doNotTrack: opts?.dnt === undefined ? null : opts.dnt,
    globalPrivacyControl: opts?.gpc ?? false,
  });
  vi.stubGlobal("document", { referrer: "https://news.example/story?token=abc" });
  return { data, sendBeacon };
}

async function bodyOf(sendBeacon: ReturnType<typeof vi.fn>, call = 0) {
  const blob = sendBeacon.mock.calls[call]?.[1] as Blob;
  return JSON.parse(await blob.text()) as { path?: string; postcode?: string; consent?: boolean };
}

beforeEach(() => {
  vi.unstubAllGlobals();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("rememberVisitorPostcode", () => {
  it("stores a 4-digit postcode and sends it on the visit beacon", async () => {
    const { data, sendBeacon } = installBrowser();
    expect(rememberVisitorPostcode("2150")).toBe("2150");
    expect(data.get("el_postcode")).toBe("2150");
    expect(readVisitorPostcode()).toBe("2150");
    expect(sendBeacon).toHaveBeenCalledTimes(1);
    expect(sendBeacon.mock.calls[0]?.[0]).toBe("/api/track/visit");
    expect(await bodyOf(sendBeacon)).toMatchObject({ path: "/designs", consent: true, postcode: "2150", source: "google", referrer: "news.example/story" });
  });

  it("does not send the same postcode again", () => {
    const { sendBeacon } = installBrowser();
    rememberVisitorPostcode("2150");
    rememberVisitorPostcode("2150");
    expect(sendBeacon).toHaveBeenCalledTimes(1);
  });

  it("ignores a value that is not 4 digits", () => {
    const { data, sendBeacon } = installBrowser();
    expect(rememberVisitorPostcode("215")).toBeNull();
    expect(rememberVisitorPostcode("203.0.113.10")).toBeNull();
    expect(data.size).toBe(0);
    expect(sendBeacon).not.toHaveBeenCalled();
  });

  it("keeps the postcode but does not send it when the browser asks to be left alone", () => {
    const dnt = installBrowser({ dnt: "1" });
    expect(rememberVisitorPostcode("2000")).toBe("2000");
    expect(dnt.sendBeacon).not.toHaveBeenCalled();

    const gpc = installBrowser({ gpc: true });
    expect(rememberVisitorPostcode("2000")).toBe("2000");
    expect(gpc.sendBeacon).not.toHaveBeenCalled();
  });

  it("uses the signed-in page beacon inside the customer portal", () => {
    const { sendBeacon } = installBrowser({ path: "/customers/design" });
    rememberVisitorPostcode("2154");
    expect(sendBeacon.mock.calls[0]?.[0]).toBe("/api/track/page");
  });

  it("does not send from an ops or installer page", () => {
    const ops = installBrowser({ path: "/master/ready-deals" });
    rememberVisitorPostcode("2150");
    expect(ops.sendBeacon).not.toHaveBeenCalled();
    expect(ops.data.get("el_postcode")).toBe("2150");

    const installer = installBrowser({ path: "/installers/dashboard/deals" });
    rememberVisitorPostcode("2112");
    expect(installer.sendBeacon).not.toHaveBeenCalled();
  });
});
