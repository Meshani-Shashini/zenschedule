import { describe, expect, it, vi } from "vitest";
import {
  MAX_REMOTE_RECORD_BYTES,
  SYNC_EXTENSION_KEY,
  fromRecords,
  mergeRecords,
  toRecords,
  validateRecords,
} from "./syncEngine";

const row = (collection, id, fields = {}) => ({
  collection,
  id,
  updatedAt: 10,
  deleted: false,
  ...fields,
});

describe("sync record conversion", () => {
  it("maps collections, task state, keyed records, and scalar settings", () => {
    const state = {
      extras: [{ id: "task-a", title: "Scheduled", updatedAt: 11, deleted: false }],
      backlog: [{ id: "task-b", title: "Unscheduled", updatedAt: 12, deleted: false }],
      medications: [{ id: "med-a", name: "Medicine", updatedAt: 13, deleted: false }],
      ledger: [{ id: "ledger-a", amt: 10, state: "future-ledger-state", updatedAt: 14, deleted: false }],
      habits: [{ id: "habit-a", name: "Walk", updatedAt: 15, deleted: false }],
      goals: [{ id: "goal-a", name: "Trip", updatedAt: 16, deleted: false }],
      checks: [{ id: "check-a", text: "Milk", updatedAt: 17, deleted: false }],
      notifs: [{ id: "notif-a", title: "Call", updatedAt: 18, deleted: false }],
      vitals: [{ id: 123, type: "Pulse", updatedAt: 19, deleted: false }],
      notifLog: [{ id: 456, title: "Call", updatedAt: 20, deleted: false }],
      done: { "task-a": "2026-12-14" },
      skipped: { "task-b": "2026-12-13" },
      touched: ["task-a"],
      taken: { "med-a|2026-12-14": 1 },
      freq: { "med-a": [1, 0, 1] },
      consultState: { "med-a": { follow: true, note: "Review" } },
      off: { Health: true },
      remDef: { Personal: 30 },
      shift: 15,
      restS: 22,
      restE: 6,
      baseCur: "LKR",
      budget: 100,
      creditOpen: 10,
      creditPaid: 2,
      surplus: 4,
      compact: true,
      autoRead: false,
      mCredit: false,
      notifOn: true,
      hideDetailsOnLockScreen: true,
      smallText: false,
      fontSize: "large",
      emg: { name: "Contact" },
      snz: { alarm: 1 },
      dis: { alert: 1 },
      version: 9,
      savedAt: 100,
      imagesMigrated: true,
    };

    const records = toRecords(state);
    const byCollection = (collection) => records.filter((record) => record.collection === collection);

    expect(byCollection("tasks")).toMatchObject([
      { id: "task-a", state: "scheduled", title: "Scheduled" },
      { id: "task-b", state: "backlog", title: "Unscheduled" },
    ]);
    expect(byCollection("taken")[0]).toMatchObject({ id: "med-a|2026-12-14", value: 1 });
    expect(byCollection("touched")[0]).toMatchObject({ id: "task-a", value: true });
    expect(byCollection("settings")).toHaveLength(12);
    for (const key of ["notifOn", "autoRead", "compact", "smallText"]) {
      expect(byCollection("settings").some((record) => record.id === key)).toBe(false);
    }
    expect(records.some((record) => ["snz", "dis", "version", "savedAt", "imagesMigrated"].includes(record.collection))).toBe(false);
    expect(records).toHaveLength(10 + 8 + 12);
    expect(byCollection("settings").some((record) => record.id === "fontSize")).toBe(true);

    const base = {
      snz: state.snz,
      dis: state.dis,
      version: state.version,
      savedAt: state.savedAt,
      imagesMigrated: state.imagesMigrated,
      notifOn: state.notifOn,
      autoRead: state.autoRead,
      compact: state.compact,
      smallText: state.smallText,
      fontSize: state.fontSize,
    };
    const restored = fromRecords(records, base);

    expect(restored.extras).toMatchObject([{ id: "task-a", title: "Scheduled" }]);
    expect(restored.backlog).toMatchObject([{ id: "task-b", title: "Unscheduled" }]);
    expect(restored.taken).toEqual(state.taken);
    expect(restored.touched).toEqual(state.touched);
    expect(restored.off).toEqual(state.off);
    expect(restored.remDef).toEqual(state.remDef);
    expect(restored.ledger[0].state).toBe("future-ledger-state");
    expect(restored.settings).toBeUndefined();
    for (const key of [
      "snz", "dis", "version", "savedAt", "imagesMigrated",
      "notifOn", "autoRead", "compact", "smallText",
      "fontSize",
    ]) {
      expect(restored[key]).toBe(base[key]);
    }
  });

  it("keeps device-specific settings local, including matching records in the sidecar", () => {
    const state = {
      notifOn: true,
      autoRead: false,
      compact: true,
      smallText: false,
      __syncRecords: [
        row("settings", "notifOn", { value: false }),
        row("settings", "futureSetting", { value: "keep" }),
      ],
    };
    const records = toRecords(state);
    const restored = fromRecords([
      ...records,
      row("settings", "notifOn", { value: false }),
      row("settings", "autoRead", { value: true }),
      row("settings", "compact", { value: false }),
      row("settings", "smallText", { value: true }),
    ], state);

    const settingIds = records.filter((record) => record.collection === "settings").map((record) => record.id);
    for (const key of ["notifOn", "autoRead", "compact", "smallText"]) {
      expect(settingIds).not.toContain(key);
    }
    expect(restored).toMatchObject({
      notifOn: true,
      autoRead: false,
      compact: true,
      smallText: false,
    });
    expect(restored[SYNC_EXTENSION_KEY]).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ collection: "settings", id: "notifOn" }),
      ]),
    );
    expect(restored[SYNC_EXTENSION_KEY]).toContainEqual(
      expect.objectContaining({ collection: "settings", id: "futureSetting" }),
    );
  });

  it("strips task and ledger image fields from records and restores local image fields by ID", () => {
    const localState = {
      extras: [{
        id: "task-image",
        title: "Local title",
        receiptId: "task-receipt",
        rcpt: "legacy-receipt",
        img: "legacy-scan",
        updatedAt: 12,
        deleted: false,
      }],
      backlog: [],
      ledger: [{
        id: "ledger-image",
        amt: 20,
        receiptId: "ledger-receipt",
        rcpt: "ledger-legacy",
        img: "ledger-scan",
        updatedAt: 13,
        deleted: false,
      }],
    };
    const records = toRecords(localState);

    expect(records.filter((record) => record.collection === "tasks" || record.collection === "ledger")
      .some((record) => ["receiptId", "rcpt", "img"].some((field) => field in record))).toBe(false);

    const remoteRecords = records.map((record) => record.collection === "tasks"
      ? { ...record, title: "Remote title" }
      : record);
    const restored = fromRecords(remoteRecords, localState);

    expect(restored.extras[0]).toMatchObject({
      id: "task-image",
      title: "Remote title",
      receiptId: "task-receipt",
      rcpt: "legacy-receipt",
      img: "legacy-scan",
    });
    expect(restored.ledger[0]).toMatchObject({
      id: "ledger-image",
      receiptId: "ledger-receipt",
      rcpt: "ledger-legacy",
      img: "ledger-scan",
    });
  });

  it("drops done, skipped, and touched records that have no active task", () => {
    const records = [
      row("tasks", "active", { state: "scheduled" }),
      row("tasks", "deleted", { state: "backlog", deleted: true }),
      row("done", "active", { value: "2026-12-14" }),
      row("done", "deleted", { value: "2026-12-14" }),
      row("skipped", "missing", { value: "2026-12-14" }),
      row("touched", "deleted", { value: true }),
      row("touched", "active", { value: true }),
    ];

    const restored = fromRecords(records);

    expect(restored.done).toEqual({ active: "2026-12-14" });
    expect(restored.skipped).toEqual({});
    expect(restored.touched).toEqual(["active"]);
    expect(restored.backlog[0]).toMatchObject({ id: "deleted", deleted: true });
    expect(restored[SYNC_EXTENSION_KEY].some((record) => record.id === "deleted" && record.collection === "done")).toBe(false);
  });

  it("preserves unknown collections and future fields across round trips", () => {
    const task = row("tasks", "task-a", { state: "scheduled", futureField: { enabled: true } });
    const future = row("futureCollection", "future-a", { futureValue: ["keep", 2] });
    const setting = row("settings", "futureSetting", { value: "future", futureField: 17 });
    const restored = fromRecords([task, future, setting]);

    expect(restored.extras[0].futureField).toEqual({ enabled: true });
    expect(restored[SYNC_EXTENSION_KEY]).toContainEqual(future);
    expect(restored[SYNC_EXTENSION_KEY]).toContainEqual(setting);
    expect(toRecords(restored)).toEqual(expect.arrayContaining([task, future, setting]));
  });

  it("preserves map-record tombstones and per-key timestamps through state conversion", () => {
    const state = {
      savedAt: 50,
      extras: [
        { id: "task", updatedAt: 10, deleted: false },
        { id: "removed-task", updatedAt: 11, deleted: false },
      ],
      done: { task: "2026-12-14" },
      __syncRecords: [
        row("done", "removed-task", { value: "2026-12-01", updatedAt: 40, deleted: true, future: "keep" }),
      ],
    };
    const records = toRecords(state);

    expect(records).toContainEqual(expect.objectContaining({
      collection: "done",
      id: "removed-task",
      value: "2026-12-01",
      updatedAt: 40,
      deleted: true,
      future: "keep",
    }));

    const restored = fromRecords(records);
    expect(restored.done).toEqual({ task: "2026-12-14" });
    expect(toRecords(restored)).toContainEqual(expect.objectContaining({
      collection: "done",
      id: "removed-task",
      deleted: true,
      future: "keep",
    }));
  });

  it("resolves duplicate records by updatedAt and uses deterministic deleted-first ties", () => {
    const merged = mergeRecords([
      row("settings", "budget", { value: 100, updatedAt: 10 }),
    ], [
      row("settings", "budget", { value: 200, updatedAt: 11 }),
      row("settings", "restS", { value: 22, updatedAt: 12 }),
      row("settings", "restS", { value: 0, updatedAt: 12, deleted: true }),
    ]);

    expect(merged.errors).toEqual([]);
    expect(merged.records).toContainEqual(expect.objectContaining({ id: "budget", value: 200 }));
    expect(merged.records).toContainEqual(expect.objectContaining({ id: "restS", deleted: true }));
    expect(fromRecords(merged.records).budget).toBe(200);
  });
});

describe("remote record validation", () => {
  it("skips malformed and oversized records, reports each issue, and keeps valid records", () => {
    const valid = row("habits", "h1", { name: "Walk" });
    const malformed = { collection: "tasks", id: "bad", updatedAt: 10, deleted: false, state: "other" };
    const oversized = row("futureCollection", "large", {
      content: "x".repeat(MAX_REMOTE_RECORD_BYTES + 1),
    });

    const result = validateRecords([valid, malformed, oversized]);

    expect(result.records).toEqual([valid]);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0]).toMatchObject({ index: 1, reason: expect.stringContaining("state") });
    expect(result.errors[1]).toMatchObject({ index: 2, reason: expect.stringContaining("exceeds") });
  });

  it("does not fail the whole restore when one remote record is invalid", () => {
    const onReject = vi.fn();
    const restored = fromRecords([
      row("habits", "h1", { name: "Walk" }),
      { collection: "notifs", id: "broken", deleted: false },
    ], {}, { onReject });

    expect(restored.habits).toEqual([expect.objectContaining({ id: "h1", name: "Walk" })]);
    expect(onReject).toHaveBeenCalledTimes(1);
    expect(onReject.mock.calls[0][0]).toMatchObject({ collection: "notifs", id: "broken" });
  });

  it("rejects non-array input and preserves the base state", () => {
    const base = { extras: [{ id: "keep" }], version: 9 };
    const onReject = vi.fn();

    expect(fromRecords({ collection: "tasks" }, base, { onReject })).toBe(base);
    expect(onReject).toHaveBeenCalledWith(expect.objectContaining({
      reason: "records must be an array",
    }));
  });
});
