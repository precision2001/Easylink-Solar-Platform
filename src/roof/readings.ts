import { newId } from "../core/envelope.js";
import { turnCostAud } from "../ai/model.js";
import type { Container } from "../container.js";
import { readRoofFaces, readRoofFacesEnsemble, type RoofBuilding, type RoofFaceReading, type RoofFacesRequest, type RoofTraceCall } from "./faces.js";

/**
 * One reading's time budget (11 Nov 2026). The function is stopped at 300 s;
 * the old 360 s budget let a reading run to 296 s and risk being cut off with
 * nothing saved. Stages check the budget before starting, so a reading ends by
 * about 250 s at the very worst; a usual one takes 70-100 s.
 */
export const READING_BUDGET_MS = 200_000;

/**
 * A roof reading runs in the background (event-based): the Roof Designer
 * hands over the image and gets an id straight away; RoofFacesFn reads the
 * roof with the smart model (no 29-second API limit, high effort); the
 * designer collects the result by id.
 *
 *   POST /v1/roof/faces       → { id, status: "pending" }
 *   (RoofFacesFn)               pending → done | error
 *   GET  /v1/roof/faces/:id   → { id, status, faces?, wallsDeg?, notes?, message? }
 */

export const ROOF_READING = "roof_reading";

export type RoofReadingStatus = "pending" | "done" | "error";

export type RoofReading = {
  id: string;
  status: RoofReadingStatus;
  s3Key: string;
  format: RoofFacesRequest["format"];
  widthPx: number;
  heightPx: number;
  metresPerPixel?: number;
  hint?: string;
  /** The boosted-contrast view, stored next to the image. */
  contrastKey?: string;
  /** A second aerial photo of the same frame (another source), stored next to the image, and what it is. */
  secondKey?: string;
  secondNote?: string;
  lot?: [number, number][];
  scope?: "house" | "site";
  /** Self-check rounds asked for, and how many ran. */
  review?: number;
  reviews?: number;
  /** Close-ups and edge snap after the self-check. */
  refine?: boolean;
  refined?: import("./faces.js").RefineReport;
  /** Model test only: which model read this roof instead of the usual smart model (see ROOF_TEST_MODELS). */
  smartModel?: RoofTestModel;
  timings?: import("./faces.js").ReadingTimings;
  ensemble?: import("./faces.js").EnsembleReport;
  /** The model that produced the kept trace (Astra, or Opus when a tracer fell back). */
  traceModel?: string;
  /** How many tracer calls fell back from the roof model to the smart model. */
  fallbacks?: number;
  /** Model test only: the reading whose image this one re-read. */
  rerunOf?: string;
  faces?: RoofFaceReading[];
  /** The full trace: per building its border, intersection points, lines, faces and obstructions. */
  buildings?: RoofBuilding[];
  noRoof?: boolean;
  wallsDeg?: number | null;
  notes?: string;
  message?: string;
  decisionId?: string;
  createdAt: string;
  finishedAt?: string;
};

/**
 * Models that may re-read a stored roof for a side-by-side test (owner, 29 Nov
 * 2026). Fable models are only offered through Bedrock's global profile from
 * Sydney and need the account's data retention set to aws_review.
 */
export const ROOF_TEST_MODELS = {
  "opus-5-5": "au.anthropic.claude-opus-5-5",
  "fable-5-2": "global.anthropic.claude-fable-5-2",
  /** Three Opus tracers at once, compared (owner, 2 Dec 2026). */
  "opus-5-5-x3": "au.anthropic.claude-opus-5-5",
} as const;
export type RoofTestModel = keyof typeof ROOF_TEST_MODELS;

/** Opus stays the fallback and the model for close-ups when the tracer is someone else. */
export const ROOF_TRACE_FALLBACK = "au.anthropic.claude-opus-5-5";

/**
 * The live tracer, when ROOF_TRACE_MODEL names a model other than the smart
 * model. A model test (smartModel on the reading) does not use this: that
 * reading stays on the model it asked for. Unset or equal to the smart model
 * means every step stays on the smart model, which is the rollback.
 */
export function roofTraceCall(c: Container, testModel?: RoofTestModel, env: NodeJS.ProcessEnv = process.env): RoofTraceCall | undefined {
  if (testModel) return undefined;
  const traceId = (env.ROOF_TRACE_MODEL ?? "").trim();
  const smartId = (env.MODEL_SMART_ID ?? "").trim() || ROOF_TRACE_FALLBACK;
  if (!traceId || traceId === smartId) return undefined;
  return {
    tracer: c.modelFor(traceId),
    tracerId: traceId,
    fallback: { model: c.model, modelId: smartId },
    check: c.model,
    checkId: smartId,
  };
}

/** How many tracers read a roof at once: 3 normally (ROOF_TRACERS overrides); 1 for a single-model test. */
export function roofTracers(smartModel?: RoofTestModel, env: NodeJS.ProcessEnv = process.env): number {
  if (smartModel === "opus-5-5-x3") return 3;
  if (smartModel) return 1;
  const n = Number(env.ROOF_TRACERS ?? 3);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : 3;
}

/** Re-read a stored roof's image with another model, as a new reading (nothing else changes). */
export async function rerunRoofReading(c: Container, sourceId: string, smartModel: RoofTestModel, now = new Date()): Promise<RoofReading | undefined> {
  const src = await getRoofReading(c, sourceId);
  if (!src) return undefined;
  const row: RoofReading = {
    id: newId("roof_"),
    status: "pending",
    s3Key: src.s3Key,
    format: src.format,
    widthPx: src.widthPx,
    heightPx: src.heightPx,
    metresPerPixel: src.metresPerPixel,
    hint: src.hint,
    contrastKey: src.contrastKey,
    secondKey: src.secondKey,
    secondNote: src.secondNote,
    lot: src.lot,
    scope: src.scope,
    review: src.review,
    refine: src.refine,
    smartModel,
    rerunOf: src.id,
    createdAt: now.toISOString(),
  };
  await c.store.putRecord(ROOF_READING, row);
  await c.dispatchRoofReading(row.id);
  return row;
}

const CONTENT_TYPE: Record<RoofFacesRequest["format"], string> = { png: "image/png", jpeg: "image/jpeg", webp: "image/webp" };

/** Store the image and the request, then hand the work to the background reader. */
export async function startRoofReading(c: Container, req: RoofFacesRequest, now = new Date()): Promise<RoofReading> {
  const id = newId("roof_");
  const s3Key = `roof/${id}.${req.format === "jpeg" ? "jpg" : req.format}`;
  await c.roofImages.put(s3Key, Buffer.from(req.imageBase64, "base64"), CONTENT_TYPE[req.format]);
  const contrastKey = req.contrastBase64 ? s3Key.replace(/(\.[a-z]+)$/, "-contrast$1") : undefined;
  if (contrastKey && req.contrastBase64) await c.roofImages.put(contrastKey, Buffer.from(req.contrastBase64, "base64"), CONTENT_TYPE[req.format]);
  const secondKey = req.secondImageBase64 ? s3Key.replace(/(\.[a-z]+)$/, "-second$1") : undefined;
  if (secondKey && req.secondImageBase64) await c.roofImages.put(secondKey, Buffer.from(req.secondImageBase64, "base64"), CONTENT_TYPE[req.format]);
  const row: RoofReading = {
    id,
    status: "pending",
    s3Key,
    format: req.format,
    widthPx: req.widthPx,
    heightPx: req.heightPx,
    metresPerPixel: req.metresPerPixel,
    hint: req.hint,
    contrastKey,
    secondKey,
    secondNote: req.secondImageNote,
    lot: req.lot,
    scope: req.scope,
    review: req.review,
    refine: req.refine,
    smartModel: req.smartModel,
    createdAt: now.toISOString(),
  };
  await c.store.putRecord(ROOF_READING, row);
  await c.dispatchRoofReading(id);
  return row;
}

export async function getRoofReading(c: Container, id: string): Promise<RoofReading | undefined> {
  return (await c.store.getRecord(ROOF_READING, id)) as RoofReading | undefined;
}

/** The background step: read the roof, record the decision, store the faces (or the error). */
export async function processRoofReading(c: Container, id: string, now = () => new Date()): Promise<RoofReading | undefined> {
  const row = await getRoofReading(c, id);
  if (!row || row.status !== "pending") return row;
  const finish = async (patch: Partial<RoofReading>) => {
    const done: RoofReading = { ...row, ...patch, finishedAt: now().toISOString() };
    await c.store.putRecord(ROOF_READING, done);
    return done;
  };
  try {
    const img = await c.roofImages.get(row.s3Key);
    if (!img) return finish({ status: "error", message: "The roof image could not be read back." });
    const contrast = row.contrastKey ? await c.roofImages.get(row.contrastKey) : null;
    const second = row.secondKey ? await c.roofImages.get(row.secondKey) : null;
    const model = row.smartModel ? c.modelFor(ROOF_TEST_MODELS[row.smartModel]) : c.model;
    const trace = roofTraceCall(c, row.smartModel);
    const faceReq = {
      imageBase64: Buffer.from(img).toString("base64"),
      contrastBase64: contrast ? Buffer.from(contrast).toString("base64") : undefined,
      secondImageBase64: second ? Buffer.from(second).toString("base64") : undefined,
      secondImageNote: row.secondNote,
      format: row.format,
      widthPx: row.widthPx,
      heightPx: row.heightPx,
      metresPerPixel: row.metresPerPixel,
      hint: row.hint,
      lot: row.lot,
      scope: row.scope ?? "house",
      review: row.review ?? 2,
      refine: row.refine ?? false,
    };
    // Three tracers at once is the normal way to read a roof (owner, 2 Dec 2026:
    // about a third faster, at least as accurate, about 26% more per roof).
    // ROOF_TRACERS=1 or a single-model test ("opus-5-5", "fable-5-2") reads with one tracer and a self-check.
    const tracers = roofTracers(row.smartModel);
    const r = tracers > 1 ? await readRoofFacesEnsemble(model, faceReq, tracers, READING_BUDGET_MS, trace) : await readRoofFaces(model, faceReq, READING_BUDGET_MS, trace);
    const decisionId = newId("dec_");
    await c.store.putDecision({
      id: decisionId,
      agentId: "roof-designer",
      eventId: null,
      subject: null,
      reasoningSummary: `Traced ${r.buildings.length} roof${r.buildings.length === 1 ? "" : "s"}: ${r.buildings.reduce((n, b) => n + b.lines.length, 0)} lines, ${r.buildings.reduce((n, b) => n + b.points.length, 0)} intersection points, ${r.faces.length} face${r.faces.length === 1 ? "" : "s"}; checked against the photo ${r.reviews} time${r.reviews === 1 ? "" : "s"}.${r.traceModel ? ` Kept trace: ${r.traceModel}.` : ""}${r.fallbacks ? ` ${r.fallbacks} tracer call${r.fallbacks === 1 ? "" : "s"} fell back to the smart model.` : ""}${r.refined ? ` Missed sections added: ${r.refined.sections}. Intersection rule: ${r.refined.calculated} points calculated from measured lines, ${r.refined.marked} marked for a site check; close-ups flagged ${r.refined.closeupFlags}; ${r.refined.notConfirmed} not confirmed on their own.` : ""}${r.noRoof ? " No roof." : ""}${r.notes ? ` ${r.notes.slice(0, 300)}` : ""}`,
      action: null,
      autonomyLevel: null,
      outcome: "no_action",
      approverId: null,
      costAud: Math.round((r.costAud ?? turnCostAud("smart", { usage: r.usage })) * 10000) / 10000,
      contextHash: null,
      createdAt: now().toISOString(),
    });
    return finish({ status: "done", faces: r.faces, buildings: r.buildings, noRoof: r.noRoof, wallsDeg: r.wallsDeg, notes: r.notes, reviews: r.reviews, refined: r.refined, timings: r.timings, ensemble: (r as { ensemble?: import("./faces.js").EnsembleReport }).ensemble, traceModel: r.traceModel, fallbacks: r.fallbacks, decisionId });
  } catch (err) {
    console.error("roof reading", id, err);
    return finish({ status: "error", message: "The roof could not be read." });
  }
}
