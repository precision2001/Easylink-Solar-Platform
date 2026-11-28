import { describe, expect, it } from "vitest";
import { MemoryStore } from "../src/store/memory.js";
import { ROOF_READING } from "../src/roof/readings.js";
import { roofWatch, TIMED_OUT_MESSAGE } from "../src/roof/watch.js";

const NOW = new Date("2026-11-28T16:00:00Z");
const ago = (min: number) => new Date(NOW.getTime() - min * 60_000).toISOString();
const reading = (id: string, over: Record<string, unknown>) => ({ id, status: "pending", s3Key: `roof/${id}.jpg`, format: "jpeg", widthPx: 10, heightPx: 10, createdAt: ago(1), ...over });

describe("roof watch", () => {
  it("marks a reading stuck past the limit as failed and leaves a running one alone", async () => {
    const store = new MemoryStore();
    await store.putRecord(ROOF_READING, reading("roof_stuck", { createdAt: ago(30) }));
    await store.putRecord(ROOF_READING, reading("roof_running", { createdAt: ago(6) }));
    await store.putRecord(ROOF_READING, reading("roof_done", { status: "done", createdAt: ago(40), finishedAt: ago(38) }));

    const r = await roofWatch(store, NOW);
    expect(r.timedOut).toEqual(["roof_stuck"]);
    expect(await store.getRecord(ROOF_READING, "roof_stuck")).toMatchObject({ status: "error", message: TIMED_OUT_MESSAGE, timedOut: true });
    expect((await store.getRecord(ROOF_READING, "roof_running"))?.status).toBe("pending");
    expect((await store.getRecord(ROOF_READING, "roof_done"))?.status).toBe("done");

    const alerts = await store.listInbox({ status: "open", kind: "alert" });
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ agentId: "roof-watch", title: "Roof reading: 1 ran out of time" });
  });

  it("reports other failures once, and adds to the open alert instead of raising another", async () => {
    const store = new MemoryStore();
    await store.putRecord(ROOF_READING, reading("roof_a", { createdAt: ago(30) }));
    await roofWatch(store, NOW);

    const later = new Date(NOW.getTime() + 5 * 60_000);
    await store.putRecord(ROOF_READING, reading("roof_b", { status: "error", message: "The roof could not be read.", createdAt: ago(3), finishedAt: new Date(NOW.getTime() + 2 * 60_000).toISOString() }));
    const second = await roofWatch(store, later);
    expect(second.timedOut).toEqual([]);
    expect(second.failed).toEqual([{ id: "roof_b", message: "The roof could not be read." }]);

    const third = await roofWatch(store, new Date(later.getTime() + 5 * 60_000));
    expect(third.failed).toEqual([]);
    expect(third.alertId).toBeNull();

    const alerts = await store.listInbox({ status: "open", kind: "alert" });
    expect(alerts).toHaveLength(1);
    expect(alerts[0]?.title).toBe("Roof reading: 1 ran out of time, 1 failed");
  });

  it("does nothing when all readings are healthy", async () => {
    const store = new MemoryStore();
    await store.putRecord(ROOF_READING, reading("roof_ok", { status: "done", createdAt: ago(10), finishedAt: ago(8) }));
    const r = await roofWatch(store, NOW);
    expect(r).toEqual({ timedOut: [], failed: [], alertId: null });
    expect(await store.listInbox({ status: "open" })).toHaveLength(0);
  });
});
