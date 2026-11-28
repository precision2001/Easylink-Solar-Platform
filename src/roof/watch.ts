import { newId } from "../core/envelope.js";
import type { InboxItem, Store } from "../store/types.js";
import { ROOF_READING, type RoofReading } from "./readings.js";

/**
 * Roof watch: a timed check that keeps roof readings from failing silently.
 *
 * RoofFacesFn has 15 minutes for one reading. If it runs out of time it is cut
 * off mid-flight, so nothing marks the reading as failed: it stays "pending"
 * for ever, the Roof Designer keeps waiting, and nobody is told. That is what
 * happened to 5 readings on 29 Nov 2026 (14 timed-out runs, counting retries).
 *
 * Every few minutes this:
 *  - marks a reading still pending after 16 minutes as failed, with a message
 *    the Roof Designer can show ("run it again"). Marking it also stops the
 *    automatic retries from re-reading it and paying for the model twice more;
 *  - notices readings that failed for any other reason since the last check;
 *  - raises one alert in the approvals inbox saying how many and why.
 *
 * It reads and writes reading records only. It does not touch the roof reader
 * itself, its model or its settings.
 */
export const ROOF_WATCH = "roof_watch";
export const STALE_AFTER_MS = 16 * 60_000;
export const TIMED_OUT_MESSAGE = "This roof took too long to read and was stopped. Please run the reading again.";

type Row = RoofReading & { timedOut?: boolean };
type WatchState = { id: string; lastCheckedAt?: string };

export type RoofWatchResult = { timedOut: string[]; failed: { id: string; message: string }[]; alertId: string | null };

export async function roofWatch(store: Store, now = new Date()): Promise<RoofWatchResult> {
  const nowIso = now.toISOString();
  const rows = (await store.listRecords(ROOF_READING)) as unknown as Row[];
  const state = (await store.getRecord(ROOF_WATCH, "state")) as WatchState | undefined;
  const since = state?.lastCheckedAt ?? new Date(now.getTime() - 5 * 60_000).toISOString();

  const timedOut: string[] = [];
  for (const row of rows) {
    if (row.status !== "pending") continue;
    if (now.getTime() - new Date(row.createdAt).getTime() < STALE_AFTER_MS) continue;
    // Read it again just before writing: it may have finished while this ran.
    const fresh = (await store.getRecord(ROOF_READING, row.id)) as unknown as Row | undefined;
    if (!fresh || fresh.status !== "pending") continue;
    await store.putRecord(ROOF_READING, { ...fresh, status: "error", message: TIMED_OUT_MESSAGE, timedOut: true, finishedAt: nowIso });
    timedOut.push(row.id);
  }

  const failed = rows
    .filter((r) => r.status === "error" && !r.timedOut && !!r.finishedAt && r.finishedAt > since && r.finishedAt <= nowIso)
    .map((r) => ({ id: r.id, message: r.message ?? "No reason recorded." }));

  let alertId: string | null = null;
  if (timedOut.length || failed.length) alertId = await raiseAlert(store, now, timedOut, failed);

  await store.putRecord(ROOF_WATCH, { id: "state", lastCheckedAt: nowIso });
  return { timedOut, failed, alertId };
}

/** One open alert at a time: later failures are added to it rather than stacking up. */
async function raiseAlert(store: Store, now: Date, timedOut: string[], failed: { id: string; message: string }[]): Promise<string> {
  const open = (await store.listInbox({ status: "open", kind: "alert", limit: 100 })).find((i) => i.agentId === "roof-watch");
  const before = (open?.input ?? {}) as { timedOut?: string[]; failed?: { id: string; message: string }[] };
  const allTimedOut = [...new Set([...(before.timedOut ?? []), ...timedOut])];
  const allFailed = [...(before.failed ?? []), ...failed.filter((f) => !(before.failed ?? []).some((b) => b.id === f.id))];

  const parts: string[] = [];
  if (allTimedOut.length) parts.push(`${allTimedOut.length} ran out of time`);
  if (allFailed.length) parts.push(`${allFailed.length} failed`);
  const reasons = [...new Set(allFailed.map((f) => f.message))].slice(0, 5);
  const reasoning = [
    allTimedOut.length
      ? `${allTimedOut.length} roof reading${allTimedOut.length === 1 ? "" : "s"} did not finish inside the 15-minute limit. Each was marked as failed so the Roof Designer stops waiting and shows "run the reading again". If this keeps happening, readings are taking longer than the limit allows and the roof reader needs looking at.`
      : "",
    allFailed.length ? `${allFailed.length} roof reading${allFailed.length === 1 ? "" : "s"} failed. Reason given: ${reasons.join(" / ")}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const item: InboxItem = {
    id: open?.id ?? newId("inb_"),
    kind: "alert",
    status: "open",
    title: `Roof reading: ${parts.join(", ")}`,
    agentId: "roof-watch",
    subject: null,
    action: null,
    input: { timedOut: allTimedOut, failed: allFailed },
    reasoning,
    createdAt: open?.createdAt ?? now.toISOString(),
    dueAt: open?.dueAt ?? new Date(now.getTime() + 24 * 3_600_000).toISOString(),
    decisionId: null,
    resolvedBy: null,
    resolvedAt: null,
    resolution: null,
    editedInput: null,
  };
  await store.putInbox(item);
  return item.id;
}
