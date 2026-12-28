import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/public/browser-settings/route";

const json = (body: unknown, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => body });
const SETTINGS = { backendApiBaseUrl: "https://api.test/api/v1", googleClientId: "id", livekitUrl: "wss://lk", clarityWebsiteId: "cw1", clarityPortalsId: "cp1" };

beforeEach(() => vi.resetModules());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("browser settings", () => {
  it("the route returns only the named public settings", async () => {
    vi.stubEnv("NEXT_PUBLIC_BACKEND_API_BASE_URL", "https://api.test/api/v1/");
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "id");
    vi.stubEnv("NEXT_PUBLIC_LIVEKIT_URL", "wss://lk");
    vi.stubEnv("CLARITY_WEBSITE_ID", "cw1");
    vi.stubEnv("CLARITY_PORTALS_ID", "cp1");
    vi.stubEnv("GOOGLE_MAPS_API_KEY", "secret");
    vi.stubEnv("CLARITY_WEBSITE_TOKEN", "secret-token");
    expect(await (await GET()).json()).toEqual(SETTINGS);
  });

  it("asks once per page and tries again after a failure", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(json({}, false)).mockResolvedValue(json(SETTINGS));
    vi.stubGlobal("fetch", fetchMock);
    const { getBrowserSettings } = await import("./browserSettings");
    expect((await getBrowserSettings()).googleClientId).toBe("");
    await Promise.all([getBrowserSettings(), getBrowserSettings()]);
    expect(await getBrowserSettings()).toEqual(SETTINGS);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("Afterpay and Zip limits come from the backend named in the settings", async () => {
    const fetchMock = vi.fn(async (url: string) =>
      url === "/api/public/browser-settings"
        ? json(SETTINGS)
        : json({ data: { configured: true, min: 100, max: 400000 } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { fetchAfterpayConfig } = await import("./afterpayConfig");
    const { fetchZipConfig } = await import("./zipConfig");
    expect((await fetchAfterpayConfig()).configured).toBe(true);
    expect((await fetchZipConfig()).configured).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/api/v1/payments/afterpay/config");
    expect(fetchMock).toHaveBeenCalledWith("https://api.test/api/v1/payments/zip/config");
  });
});
