/**
 * How far the roof design has got, for the bar customers see while they wait.
 *
 * The roof AI sends no percentage, so this is an estimate: each real stage has
 * its own part of the bar, and within a stage the bar slows towards the end of
 * that part. It can't pass a stage that hasn't finished, and 100% is shown only
 * once the panels are placed.
 */
export type RoofStage = "images" | "lines" | "reading";

/** from/to: the stage's part of the bar (%). pace: seconds to cover about two thirds of it. */
const STAGES: Record<RoofStage, { from: number; to: number; pace: number }> = {
  images: { from: 2, to: 12, pace: 4 },
  lines: { from: 12, to: 24, pace: 6 },
  // Measured 29 Dec 2026: about a minute for a typical house, up to 4 minutes for a complex one.
  reading: { from: 24, to: 89, pace: 45 },
};

export const ROOF_DRAWN_PCT = 90;

export function roofProgressPct(stage: RoofStage, secondsInStage: number): number {
  const { from, to, pace } = STAGES[stage];
  return Math.floor(from + (to - from) * (1 - Math.exp(-Math.max(0, secondsInStage) / pace)));
}
