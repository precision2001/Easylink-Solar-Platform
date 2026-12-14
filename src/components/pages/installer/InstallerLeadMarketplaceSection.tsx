"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { LeadMarketplaceCard } from "@/components/pages/installer/lead-marketplace/LeadMarketplaceCard";
import { LeadMarketplaceFilterBar } from "@/components/pages/installer/lead-marketplace/LeadMarketplaceFilterBar";
import { fetchPublicMarketplaceLeads } from "@/lib/public/marketplace-leads";
import {
  INSTALLER_LEAD_MARKETPLACE_FALLBACK,
  INSTALLER_LEAD_MARKETPLACE_SECTION,
  type InstallerLeadMarketplaceCard,
} from "@/utils/constant";

function useDebouncedValue<T>(value: T, delay: number): T {
  const [d, setD] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setD(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return d;
}

/** Rows shown per fold; each "Show more" opens one more fold of this many rows. */
const ROWS_PER_FOLD = 3;

/** Cards per row, matching the grid: 1 column, 2 from sm (640px), 4 from xl (1280px). */
function useGridColumns(): number {
  const [cols, setCols] = useState(4);
  useEffect(() => {
    const sm = window.matchMedia("(min-width: 640px)");
    const xl = window.matchMedia("(min-width: 1280px)");
    const update = () => setCols(xl.matches ? 4 : sm.matches ? 2 : 1);
    update();
    sm.addEventListener("change", update);
    xl.addEventListener("change", update);
    return () => {
      sm.removeEventListener("change", update);
      xl.removeEventListener("change", update);
    };
  }, []);
  return cols;
}

function filterLocal(
  cards: readonly InstallerLeadMarketplaceCard[],
  f: {
    buildingType: string;
    systemType: string;
    city: string;
    postcode: string;
  },
) {
  return cards.filter((c) => {
    if (f.buildingType && c.buildingType !== f.buildingType) return false;
    if (f.systemType && c.system !== f.systemType) return false;
    if (f.city && c.city !== f.city) return false;
    if (f.postcode && !(c.postcode ?? "").includes(f.postcode)) return false;
    return true;
  });
}

function hintsFromCards(cards: readonly InstallerLeadMarketplaceCard[]) {
  return {
    buildingTypes: [...new Set(cards.map((c) => c.buildingType))].sort(),
    systemTypes: [...new Set(cards.map((c) => c.system))].sort(),
    cities: [...new Set(cards.map((c) => c.city))].sort(),
  };
}

/**
 * Figma Final Designs 3:2206 — public installer landing; live data from GET /api/public/leads
 * (proxies unauthenticated GET /leads/marketplace).
 */
export function InstallerLeadMarketplaceSection() {
  const [buildingType, setBuildingType] = useState("");
  const [systemType, setSystemType] = useState("");
  const [city, setCity] = useState("");
  const [postcodeInput, setPostcodeInput] = useState("");
  const debouncedPostcode = useDebouncedValue(postcodeInput, 320);

  const [remoteRows, setRemoteRows] = useState<InstallerLeadMarketplaceCard[]>(
    [],
  );
  const [hints, setHints] = useState({
    buildingTypes: [] as string[],
    systemTypes: [] as string[],
    cities: [] as string[],
  });
  const [usedFallback, setUsedFallback] = useState(false);
  const [loading, setLoading] = useState(true);

  const refreshRemote = useCallback(async () => {
    setLoading(true);
    try {
      const { leads, meta } = await fetchPublicMarketplaceLeads({
        page: 1,
        limit: 80,
        buildingType: buildingType || undefined,
        systemType: systemType || undefined,
        city: city || undefined,
        postcode: debouncedPostcode || undefined,
      });
      setRemoteRows(leads);
      setHints({
        buildingTypes: meta.filterHints?.buildingTypes ?? [],
        systemTypes: meta.filterHints?.systemTypes ?? [],
        cities: meta.filterHints?.cities ?? [],
      });
      setUsedFallback(false);
    } catch {
      setUsedFallback(true);
      setRemoteRows([]);
      setHints(hintsFromCards(INSTALLER_LEAD_MARKETPLACE_FALLBACK));
    } finally {
      setLoading(false);
    }
  }, [buildingType, systemType, city, debouncedPostcode]);

  useEffect(() => {
    void refreshRemote();
  }, [refreshRemote]);

  const displayed = useMemo(() => {
    if (!usedFallback) return remoteRows;
    return filterLocal(INSTALLER_LEAD_MARKETPLACE_FALLBACK, {
      buildingType,
      systemType,
      city,
      postcode: debouncedPostcode,
    });
  }, [
    usedFallback,
    remoteRows,
    buildingType,
    systemType,
    city,
    debouncedPostcode,
  ]);

  const columns = useGridColumns();
  const [folds, setFolds] = useState(1);
  // A new search starts again at one fold.
  useEffect(() => {
    setFolds(1);
  }, [buildingType, systemType, city, debouncedPostcode]);
  const perFold = columns * ROWS_PER_FOLD;
  const visible = displayed.slice(0, folds * perFold);
  const remaining = displayed.length - visible.length;

  const {
    heading,
    signUpCta,
    signUpHref,
    apiFallbackNotice,
  } = INSTALLER_LEAD_MARKETPLACE_SECTION;

  return (
    <section
      className="bg-lead-marketplace-page-bg"
      data-node-id="3:2206"
      aria-labelledby="installer-lead-marketplace-heading"
    >
      <div className="mx-auto max-w-[1260px] px-4 py-12 sm:px-6 sm:py-14 lg:px-[90px] lg:py-16">
        <h2
          id="installer-lead-marketplace-heading"
          className="text-center font-source-sans text-[22px] font-bold tracking-tight text-ink md:text-[24px]"
        >
          {heading}
        </h2>

        {usedFallback ? (
          <p
            className="mx-auto mt-3 max-w-2xl text-center font-source-sans text-[14px] leading-relaxed text-muted"
            role="status"
          >
            {apiFallbackNotice}
          </p>
        ) : null}

        <div className="mt-8 lg:mt-10">
          <LeadMarketplaceFilterBar
            buildingType={buildingType}
            systemType={systemType}
            city={city}
            postcode={postcodeInput}
            buildingTypes={hints.buildingTypes}
            systemTypes={hints.systemTypes}
            cities={hints.cities}
            onBuildingType={setBuildingType}
            onSystemType={setSystemType}
            onCity={setCity}
            onPostcode={setPostcodeInput}
          />
        </div>

        <div className="mt-10">
          {loading ? (
            <p className="py-16 text-center font-source-sans text-[15px] text-muted">
              Loading leads…
            </p>
          ) : displayed.length === 0 ? (
            <p
              className="rounded-xl border border-dashed border-lead-marketplace-card-border bg-white py-16 text-center font-source-sans text-[15px] text-muted"
              role="status"
            >
              No leads match these filters. Try clearing postcode or choosing
              &ldquo;All&rdquo; in the dropdowns.
            </p>
          ) : (
            <>
            <ul
              id="installer-lead-marketplace-list"
              className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4 xl:gap-6"
            >
              {visible.map((card) => (
                <li key={card.id}>
                  <LeadMarketplaceCard
                    card={card}
                    signUpLabel={signUpCta}
                    signUpHref={signUpHref}
                  />
                </li>
              ))}
            </ul>
            {displayed.length > perFold ? (
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <p className="m-0 w-full text-center font-source-sans text-[14px] text-muted" role="status">
                  Showing {visible.length} of {displayed.length} leads
                </p>
                {remaining > 0 ? (
                  <button
                    type="button"
                    aria-controls="installer-lead-marketplace-list"
                    onClick={() => setFolds((f) => f + 1)}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-lead-marketplace-button px-6 font-source-sans text-[16px] font-semibold text-white transition-opacity hover:opacity-95"
                  >
                    Show {Math.min(remaining, perFold)} more lead{Math.min(remaining, perFold) === 1 ? "" : "s"}
                    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </button>
                ) : null}
                {folds > 1 ? (
                  <button
                    type="button"
                    aria-controls="installer-lead-marketplace-list"
                    onClick={() => {
                      setFolds(1);
                      document
                        .getElementById("installer-lead-marketplace-heading")
                        ?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    className="inline-flex min-h-[48px] items-center rounded-lg border-2 border-lead-marketplace-button bg-white px-6 font-source-sans text-[16px] font-semibold text-ink"
                  >
                    Show fewer
                  </button>
                ) : null}
              </div>
            ) : null}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
