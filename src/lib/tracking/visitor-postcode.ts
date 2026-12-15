import { analyticsAllowed, beaconPath, typedAuPostcode, visitPayload } from "@/lib/tracking/beacon";

/**
 * The visitor id is the httpOnly cookie `el_vid`, which this page cannot read.
 * The postcode is kept beside it, in this browser, so later beacons stay typed.
 */
const STORAGE_KEY = "el_postcode";

/** Public pages the visit beacon does not record. Customer portal pages use /api/track/page instead. */
const SKIP_VISIT = [/^\/master(\/|$)/, /^\/installers(\/|$)/, /^\/customers(\/|$)/, /^\/api(\/|$)/];

export function readVisitorPostcode(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return typedAuPostcode(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

function deliver(url: string, body: string) {
  if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    navigator.sendBeacon(url, new Blob([body], { type: "application/json" }));
    return;
  }
  void fetch(url, { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => undefined);
}

/**
 * Send a postcode the visitor just gave, on the beacon for the open page.
 * Do Not Track and Global Privacy Control skip the send. Ops and installer
 * pages are not recorded here; the postcode still waits for a later public page.
 */
export function sendVisitorPostcode(postcode: string): void {
  if (typeof window === "undefined") return;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (!analyticsAllowed(nav)) return;
  const code = typedAuPostcode(postcode);
  const path = beaconPath(window.location.pathname);
  if (!code || !path) return;
  if (/^\/customers\/.+/.test(path)) {
    deliver("/api/track/page", JSON.stringify({ path, postcode: code }));
    return;
  }
  if (SKIP_VISIT.some((rule) => rule.test(path))) return;
  const search = window.location.search.startsWith("?") ? window.location.search.slice(1) : window.location.search;
  deliver("/api/track/visit", JSON.stringify(visitPayload({ path, search, referrer: document.referrer, postcode: code })));
}

/**
 * Remember a 4-digit postcode and send it on this page's beacon.
 * A value that is not exactly 4 digits is ignored. The same code is not sent again.
 */
export function rememberVisitorPostcode(value: string | null | undefined): string | null {
  const code = typedAuPostcode(value);
  if (!code) return null;
  if (readVisitorPostcode() === code) return code;
  try {
    window.localStorage.setItem(STORAGE_KEY, code);
  } catch {
    /* storage unavailable; still try to send this page */
  }
  sendVisitorPostcode(code);
  return code;
}
