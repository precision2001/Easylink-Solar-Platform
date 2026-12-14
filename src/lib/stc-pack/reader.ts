import type { FormKind, Party } from "./types";

/**
 * Reads scanned forms and photos. The pack checker calls this only when the
 * structured record does not already answer the question.
 *
 * A Bedrock (or the AI platform file classifier) implementation slots in here.
 * Tests use a scripted reader and never call a model.
 */
export type FormSignatureRead = {
  party: Party;
  signed: boolean;
  signedOn: string | null;
  /** 0–1. Below 0.8 the checker asks a person instead of trusting the read. */
  confidence: number;
};

export type FormReading = { signatures: FormSignatureRead[] } | { unreadable: string };

export type PhotoReading =
  | {
      geotag: { distanceM: number; takenOn: string; confidence: number } | null;
      serials: { serial: string; confidence: number }[];
    }
  | { unreadable: string };

export interface UnstructuredReader {
  readForm(input: { form: FormKind; ref: string }): Promise<FormReading>;
  readPhoto(input: { ref: string; label: string }): Promise<PhotoReading>;
}

/** Used when a scan exists but no model is configured. The checker then asks a person. */
export const unreadReader: UnstructuredReader = {
  async readForm() {
    return { unreadable: "No form reader is configured" };
  },
  async readPhoto() {
    return { unreadable: "No photo reader is configured" };
  },
};

export function isUnreadable(reading: FormReading | PhotoReading): reading is { unreadable: string } {
  return "unreadable" in reading;
}

export const READ_CONFIDENCE = 0.8;
