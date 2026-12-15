"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { analyticsAllowed, beaconPath, visitPayload } from "@/lib/tracking/beacon";
import { readVisitorPostcode } from "@/lib/tracking/visitor-postcode";

const SKIP = [/^\/master(\/|$)/, /^\/installers(\/|$)/, /^\/customers(\/|$)/, /^\/api(\/|$)/];

/**
 * One consented page view for the public site. The cookie policy leaves this
 * on unless the browser sends Do Not Track or Global Privacy Control. The
 * body is the path, a short utm_source, the previous page's host, and a
 * 4-digit postcode when this browser already has one. The network address
 * is not in the body; the server hashes it and does not store it.
 */
export function PublicVisitBeacon() {
  const pathname = usePathname();
  const search = useSearchParams();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || SKIP.some((rule) => rule.test(pathname))) return;
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (!analyticsAllowed(nav)) return;
    const path = beaconPath(pathname);
    if (!path || path === last.current) return;
    last.current = path;
    const body = JSON.stringify(visitPayload({ path, search: search.toString(), referrer: document.referrer, postcode: readVisitorPostcode() }));
    if (navigator.sendBeacon) navigator.sendBeacon("/api/track/visit", new Blob([body], { type: "application/json" }));
    else void fetch("/api/track/visit", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => undefined);
  }, [pathname, search]);

  return null;
}
