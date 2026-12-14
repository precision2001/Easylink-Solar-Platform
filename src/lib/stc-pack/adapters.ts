import cecFile from "./data/cec-products.json";
import spvFile from "./data/spv-registry.json";
import abnFile from "./data/abn-registry.json";
import type { EquipmentKind } from "./types";

/** Solar Panel Validation. A live SPV API implements this; tests use the fixture registry. */
export type SpvResult = "verified" | "rejected" | "unknown";
export interface SpvVerifier {
  verify(serial: string): SpvResult;
}

/**
 * CEC approved-products list.
 * `rejected` is a product the loaded list explicitly excludes.
 * `not_in_list` means this list does not mention it (the fixture is not the full CEC file).
 */
export type CecHit =
  | { status: "listed"; expiresOn: string | null }
  | { status: "ended"; expiresOn: string }
  | { status: "rejected" }
  | { status: "not_in_list" };

export interface CecCatalogue {
  lookup(kind: EquipmentKind, model: string, installDate: string): CecHit;
}

/** Australian Business Register. A live ABR lookup implements this. */
export type AbnHit =
  | { status: "active"; name: string }
  | { status: "inactive"; name: string }
  | { status: "unknown" };

export interface AbnLookup {
  lookup(abn: string): AbnHit;
}

type CecRow = { kind: EquipmentKind; model: string; expiresOn?: string; rejected?: boolean };

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const abnDigits = (s: string) => s.replace(/\D/g, "");

export function fixtureSpv(extraVerified: string[] = []): SpvVerifier {
  const verified = new Set([...spvFile.verified, ...extraVerified].map((s) => s.toUpperCase()));
  const rejected = new Set(spvFile.rejected.map((s) => s.toUpperCase()));
  return {
    verify(serial) {
      const key = serial.trim().toUpperCase();
      if (rejected.has(key)) return "rejected";
      if (verified.has(key)) return "verified";
      return "unknown";
    },
  };
}

export function fixtureCec(): CecCatalogue {
  const products = cecFile.products as CecRow[];
  return {
    lookup(kind, model, installDate) {
      const row = products.find((p) => p.kind === kind && norm(p.model) === norm(model));
      if (!row) return { status: "not_in_list" };
      if (row.rejected) return { status: "rejected" };
      const day = installDate.slice(0, 10);
      if (row.expiresOn && day > row.expiresOn) return { status: "ended", expiresOn: row.expiresOn };
      return { status: "listed", expiresOn: row.expiresOn ?? null };
    },
  };
}

export function fixtureAbn(): AbnLookup {
  return {
    lookup(abn) {
      const key = abnDigits(abn);
      const row = abnFile.records.find((r) => r.abn === key);
      if (!row) return { status: "unknown" };
      return row.active ? { status: "active", name: row.name } : { status: "inactive", name: row.name };
    },
  };
}

export const defaultSpv = fixtureSpv();
export const defaultCec = fixtureCec();
export const defaultAbn = fixtureAbn();
