"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { analyticsAllowed, beaconPath } from "@/lib/tracking/beacon";
import { readVisitorPostcode } from "@/lib/tracking/visitor-postcode";

/**
 * Tells the backend which portal page is open, and how long a quote stays on
 * screen. A 4-digit postcode already kept for this browser is included.
 * Nothing about the network address is sent. The postcode is left out when
 * the browser sends Do Not Track or Global Privacy Control.
 */
export function PortalBeacons() {
  const pathname = usePathname() || "";
  useEffect(() => {
    const path = beaconPath(pathname);
    if (path) {
      const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
      const postcode = analyticsAllowed(nav) ? readVisitorPostcode() : null;
      void fetch("/api/track/page", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path, ...(postcode ? { postcode } : {}) }),
      });
    }
    const quote = new URLSearchParams(window.location.search).get("quote");
    if (!quote) return;
    const started = Date.now();
    const send = () => {
      const seconds = Math.min(3600, Math.round((Date.now() - started) / 1000));
      if (seconds < 1) return;
      void fetch("/api/track/dwell", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quoteId: quote, seconds }),
      });
    };
    const timer = window.setInterval(send, 30_000);
    const onHide = () => {
      if (document.visibilityState === "hidden") send();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onHide);
      send();
    };
  }, [pathname]);
  return null;
}
