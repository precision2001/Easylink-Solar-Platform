import { auPostcode, beaconPath, postcodeBeaconAllowed, visitBeaconBody } from "@/lib/tracking/beacon";

/**
 * The postcode a visitor typed, kept in this browser beside the first-party
 * visitor id (`el_vid`, an httpOnly cookie the page cannot read). Same one-year
 * life. Later beacons send it so the visit stays "typed". Never a raw IP.
 */
const STORAGE_KEY = "el_postcode";
const MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

type Stored = { postcode: string; at: number };

/**
 * A postcode at the end of an address the visitor chose.
 * "12 Smith St, Parramatta NSW 2150" and "... 2150, Australia" both yield 2150.
 * A street number that is not at the end does not.
 */
export function postcodeFromAddress(address: string | null | undefined): string | null {
  if (!address) return null;
  const match = address.trim().match(/(\d{4})(?:\s*,?\s*(?:Australia|AU))?\s*$/i);
  return match?.[1] ?? null;
}

/**
 * A 4-digit field, or the trailing postcode of an address.
 * A list such as "2145-2155, 2112" is not one visitor postcode.
 */
export function visitorPostcode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const exact = auPostcode(raw);
  if (exact) return exact;
  if (!/[a-z]/i.test(raw)) return null;
  return postcodeFromAddress(raw);
}

export function readVisitorPostcode(storage: Pick<Storage, "getItem"> | null, now = Date.now()): string | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Stored;
    const postcode = auPostcode(parsed?.postcode);
    if (!postcode || typeof parsed.at !== "number" || now - parsed.at > MAX_AGE_MS) return null;
    return postcode;
  } catch {
    return null;
  }
}

export function writeVisitorPostcode(storage: Pick<Storage, "setItem">, postcode: string, now = Date.now()): void {
  storage.setItem(STORAGE_KEY, JSON.stringify({ postcode, at: now }));
}

function postVisit(body: string): void {
  if (navigator.sendBeacon) navigator.sendBeacon("/api/track/visit", new Blob([body], { type: "application/json" }));
  else void fetch("/api/track/visit", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => undefined);
}

/** A public visit, including a stored postcode when this browser has one. */
export function sendPublicVisit(input: { path: string; search: string; referrer: string; postcode?: string | null }): void {
  const body = visitBeaconBody(input);
  if (body) postVisit(body);
}

function postPage(path: string, postcode: string): void {
  void fetch("/api/track/page", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path, postcode }),
  }).catch(() => undefined);
}

/**
 * Remember a postcode the visitor just typed or picked, and send it now.
 * Skipped entirely when the browser sends Do Not Track or Global Privacy
 * Control, and on the staff and installer portals.
 */
export function noteVisitorPostcode(raw: string | null | undefined): void {
  if (typeof window === "undefined") return;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  const where = postcodeBeaconAllowed(nav, window.location.pathname);
  if (where === "no") return;
  const postcode = visitorPostcode(raw);
  if (!postcode) return;
  let previous: string | null = null;
  try {
    previous = readVisitorPostcode(window.localStorage);
    if (previous !== postcode) writeVisitorPostcode(window.localStorage, postcode);
  } catch {
    previous = null;
  }
  if (previous === postcode) return;
  if (where === "page") {
    const path = beaconPath(window.location.pathname);
    if (path) postPage(path, postcode);
    return;
  }
  const body = visitBeaconBody({
    path: window.location.pathname,
    search: window.location.search,
    referrer: document.referrer,
    postcode,
  });
  if (body) postVisit(body);
}

/** The stored postcode when this page may send one. Null when analytics is off, on a staff portal, or nothing valid is kept. */
export function storedVisitorPostcode(): string | null {
  if (typeof window === "undefined") return null;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (postcodeBeaconAllowed(nav, window.location.pathname) === "no") return null;
  try {
    return readVisitorPostcode(window.localStorage);
  } catch {
    return null;
  }
}
