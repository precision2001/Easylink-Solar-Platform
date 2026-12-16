"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { beaconPath } from "@/lib/tracking/beacon";
import { storedVisitorPostcode } from "@/lib/tracking/postcode";

/**
 * Tells the backend which portal page is open, and how long a quote stays on
 * screen. Nothing about the network address is sent. A postcode this browser
 * already stored is included when analytics is allowed.
 */
export function PortalBeacons() {
  const pathname = usePathname() || "";
  useEffect(() => {
    const path = beaconPath(pathname);
    if (path) {
      const postcode = storedVisitorPostcode();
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
