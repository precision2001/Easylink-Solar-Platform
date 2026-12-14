"use client";

import { useEffect, useState } from "react";

/** Fetch a JSON API once; returns data, error and a reload function. */
export function useLive<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setError(null);
    setSettled(false);
    fetch(url, { cache: "no-store" })
      .then(async (r) => {
        const b = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(b?.message || `Request failed (${r.status})`);
        if (live) setData(b.data as T);
      })
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : "Couldn't load this"))
      .finally(() => {
        if (live) setSettled(true);
      });
    return () => {
      live = false;
    };
  }, [url, n]);
  return { data, error, settled, reload: () => setN((x) => x + 1) };
}

export const money = (c: number | null | undefined) => (c == null ? "—" : "$" + (c / 100).toLocaleString("en-AU", { minimumFractionDigits: 0, maximumFractionDigits: 0 }));
export const day = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "Australia/Sydney" }) : "—";
