import type { InstallerLeadMarketplaceCard } from "@/utils/constant";

export type MarketplaceLeadsMeta = {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  filterHints: {
    buildingTypes: string[];
    systemTypes: string[];
    cities: string[];
  };
};

type ApiEnvelope = {
  success?: boolean;
  message?: string;
  data?: InstallerLeadMarketplaceCard[];
  meta?: MarketplaceLeadsMeta;
};

export async function fetchPublicMarketplaceLeads(params: {
  page?: number;
  limit?: number;
  buildingType?: string;
  systemType?: string;
  city?: string;
  postcode?: string;
}): Promise<{ leads: InstallerLeadMarketplaceCard[]; meta: MarketplaceLeadsMeta }> {
  const sp = new URLSearchParams();
  sp.set("page", String(params.page ?? 1));
  sp.set("limit", String(params.limit ?? 24));
  if (params.buildingType?.trim())
    sp.set("buildingType", params.buildingType.trim());
  if (params.systemType?.trim()) sp.set("systemType", params.systemType.trim());
  if (params.city?.trim()) sp.set("city", params.city.trim());
  if (params.postcode?.trim()) sp.set("postcode", params.postcode.trim());

  const res = await fetch(`/api/public/leads?${sp.toString()}`, {
    cache: "no-store",
    credentials: "omit",
  });

  const json = (await res.json()) as ApiEnvelope;
  if (!res.ok) {
    throw new Error(
      typeof json.message === "string" ? json.message : "Failed to load leads",
    );
  }

  const leads = Array.isArray(json.data) ? json.data : [];
  return { leads, meta: normalizeMarketplaceMeta(json.meta, leads.length, params) };
}

/**
 * The marketplace response sometimes includes `meta` without `filterHints`
 * (or with only some of the lists). Callers read `hints.buildingTypes`
 * directly, so a missing list has to become an empty array rather than
 * throwing.
 */
export function normalizeMarketplaceMeta(
  meta: Partial<MarketplaceLeadsMeta> | null | undefined,
  leadCount: number,
  params: { page?: number; limit?: number },
): MarketplaceLeadsMeta {
  const hints = meta?.filterHints;
  return {
    pagination: meta?.pagination ?? {
      page: params.page ?? 1,
      limit: params.limit ?? 24,
      total: leadCount,
      totalPages: 1,
    },
    filterHints: {
      buildingTypes: Array.isArray(hints?.buildingTypes) ? hints.buildingTypes : [],
      systemTypes: Array.isArray(hints?.systemTypes) ? hints.systemTypes : [],
      cities: Array.isArray(hints?.cities) ? hints.cities : [],
    },
  };
}
