/**
 * Public settings for browser code, fetched from our own server.
 *
 * Next.js writes `process.env.NEXT_PUBLIC_*` into browser code at build time,
 * and the build runs in CodeBuild, which has no .env. From 15 Dec 2026 those
 * values went live empty: the /services checkout had no Google sign-in and
 * products never offered Afterpay or Zip. Use this in browser code instead.
 */
export type BrowserSettings = {
  /** No trailing slash. Empty when not set. */
  backendApiBaseUrl: string;
  googleClientId: string;
  livekitUrl: string;
  /** Microsoft Clarity project for the public website. Empty: no recording. */
  clarityWebsiteId: string;
  /** Microsoft Clarity project for the Ops, installer and customer portals. Empty: no recording there. */
  clarityPortalsId: string;
};

const EMPTY: BrowserSettings = { backendApiBaseUrl: "", googleClientId: "", livekitUrl: "", clarityWebsiteId: "", clarityPortalsId: "" };

/** One request per page load, shared by every caller. */
let inFlight: Promise<BrowserSettings> | null = null;

/** Never rejects: a failed load gives empty settings, and the next call tries again. */
export function getBrowserSettings(): Promise<BrowserSettings> {
  inFlight ??= fetch("/api/public/browser-settings")
    .then(async (res) => {
      if (!res.ok) throw new Error(`Browser settings: ${res.status}`);
      return { ...EMPTY, ...((await res.json()) as Partial<BrowserSettings>) };
    })
    .catch(() => {
      inFlight = null;
      return EMPTY;
    });
  return inFlight;
}
