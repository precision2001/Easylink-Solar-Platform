/** The one header the backend may hash. Anything else about the caller stays here. */
export function clientIpHeader(realIp: string | null | undefined): Record<string, string> {
  const ip = realIp?.trim();
  if (!ip) return {};
  return { "x-easylink-client-ip": ip };
}

/** utm_source only, with the rest of the query dropped. */
export function visitSource(search: string): string | null {
  const value = new URLSearchParams(search).get("utm_source")?.trim() ?? "";
  const clean = value.replace(/[^\w.+-]/g, "").slice(0, 80);
  return clean || null;
}

/** Host and path of the previous page. The query string is not kept. */
export function visitReferrer(raw: string): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return `${url.host}${url.pathname}`.slice(0, 160);
  } catch {
    return null;
  }
}

/** The cookie policy leaves analytics on unless the browser asks to be left alone. */
export function analyticsAllowed(nav: { doNotTrack?: string | null; globalPrivacyControl?: boolean } | null | undefined): boolean {
  if (!nav) return false;
  if (nav.doNotTrack === "1") return false;
  if (nav.globalPrivacyControl) return false;
  return true;
}

/** A path we are willing to record. Query strings are dropped so a token in the URL is not stored. */
export function beaconPath(pathname: string): string | null {
  const path = pathname.split("?")[0]?.split("#")[0] ?? "";
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("..") || path.length > 120) return null;
  return path;
}

/** A 4-digit Australian postcode. Anything else, including a network address, is ignored. */
export function typedAuPostcode(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return /^\d{4}$/.test(text) ? text : null;
}

/**
 * The postcode at the end of an address the visitor chose.
 * "12 Smith St, Parramatta NSW 2150" and the same line with ", Australia" both yield 2150.
 * A street number earlier in the line is left alone.
 */
export function postcodeFromAddress(address: string | null | undefined): string | null {
  if (!address) return null;
  const match = address.trim().match(/(?:^|[\s,])(\d{4})(?:\s*,?\s*(?:Australia|AU))?\s*$/i);
  return match?.[1] ?? null;
}

/** Body for POST /api/track/visit. The postcode is included only when it is 4 digits. */
export function visitPayload(input: { path: string; search: string; referrer: string; postcode?: string | null }): {
  path: string;
  consent: true;
  source?: string;
  referrer?: string;
  postcode?: string;
} {
  const source = visitSource(input.search);
  const referrer = visitReferrer(input.referrer);
  const postcode = typedAuPostcode(input.postcode);
  return {
    path: input.path,
    consent: true,
    ...(source ? { source } : {}),
    ...(referrer ? { referrer } : {}),
    ...(postcode ? { postcode } : {}),
  };
}
