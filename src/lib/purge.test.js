import { describe, expect, it } from "vitest";
import { purgeState } from "./purge";

const DAY = 24 * 60 * 60 * 1000;
const now = 200 * DAY;
const recentSync = now - 2 * DAY;

describe("purgeState", () => {
  it("keeps young tombstones", () => {
    const state = {
      extras: [{ id: "young", deleted: true, updatedAt: now - 89 * DAY }],
      backlog: [],
      medications: [],
      notifLog: [],
    };

    const result = purgeState(state, { now, lastSyncedAt: recentSync });

    expect(result.state.extras).toEqual(state.extras);
    expect(result.purgedCounts).toEqual({ extras: 0, backlog: 0, medications: 0, notifLog: 0 });
    expect(result.fullResyncRequired).toBe(false);
  });

  it("purges old tombstones after a recent sync and their orphaned state", () => {
    const state = {
      extras: [{ id: "task", deleted: true, updatedAt: now - 91 * DAY, receiptId: "image-task" }],
      backlog: [],
      medications: [{ id: "med", deleted: true, updatedAt: now - 92 * DAY }],
      notifLog: [{ id: "log", deleted: true, updatedAt: now - 100 * DAY }],
      done: { task: "2026-01-01", other: "2026-01-02" },
      skipped: { task: "2026-01-01" },
      touched: ["task", "other"],
      taken: { "med|2026-01-01": 1, "med-extra|2026-01-01": 1, "other|2026-01-01": 1 },
      freq: { med: [1], other: [0] },
      consultState: { med: { note: "old" }, other: { note: "keep" } },
    };

    const result = purgeState(state, { now, lastSyncedAt: recentSync });

    expect(result.purgedCounts).toEqual({ extras: 1, backlog: 0, medications: 1, notifLog: 1 });
    expect(result.imageIdsToDelete).toEqual(["image-task"]);
    expect(result.state).toMatchObject({
      extras: [],
      medications: [],
      notifLog: [],
      done: { other: "2026-01-02" },
      skipped: {},
      touched: ["other"],
      taken: { "med-extra|2026-01-01": 1, "other|2026-01-01": 1 },
      freq: { other: [0] },
      consultState: { other: { note: "keep" } },
    });
    expect(result.fullResyncRequired).toBe(false);
  });

  it.each([null, now - 91 * DAY])("keeps old tombstones when last sync is %s", (lastSyncedAt) => {
    const state = { extras: [{ id: "old", deleted: true, updatedAt: now - 100 * DAY }] };

    const result = purgeState(state, { now, lastSyncedAt });

    expect(result.state).toBe(state);
    expect(result.purgedCounts.extras).toBe(0);
    expect(result.imageIdsToDelete).toEqual([]);
    expect(result.fullResyncRequired).toBe(true);
  });

  it("does not clean or delete shared orphan data while the parent tombstone is young", () => {
    const state = {
      extras: [{ id: "task", deleted: true, updatedAt: now - 2 * DAY, receiptId: "shared-image" }],
      backlog: [],
      done: { task: "2026-01-01" },
      touched: ["task"],
    };

    const result = purgeState(state, { now, lastSyncedAt: recentSync });

    expect(result.state.done).toEqual(state.done);
    expect(result.state.touched).toEqual(state.touched);
    expect(result.imageIdsToDelete).toEqual([]);
  });

  it("retains a receipt image still referenced by another task", () => {
    const state = {
      extras: [{ id: "old", deleted: true, updatedAt: now - 100 * DAY, receiptId: "shared-image" }],
      backlog: [{ id: "active", deleted: false, receiptId: "shared-image" }],
    };

    const result = purgeState(state, { now, lastSyncedAt: recentSync });

    expect(result.state.extras).toEqual([]);
    expect(result.imageIdsToDelete).toEqual([]);
  });

  it("is idempotent", () => {
    const state = {
      extras: [{ id: "old", deleted: true, updatedAt: now - 100 * DAY }],
      backlog: [],
      medications: [],
      notifLog: [],
    };

    const first = purgeState(state, { now, lastSyncedAt: recentSync });
    const second = purgeState(first.state, { now, lastSyncedAt: recentSync });

    expect(second.state).toEqual(first.state);
    expect(second.purgedCounts).toEqual({ extras: 0, backlog: 0, medications: 0, notifLog: 0 });
    expect(second.imageIdsToDelete).toEqual([]);
  });
});
