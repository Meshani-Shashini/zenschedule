import { beforeEach, describe, expect, it, vi } from "vitest";

const { getImage, listImageIds } = vi.hoisted(() => ({
  getImage: vi.fn(),
  listImageIds: vi.fn(),
}));

vi.mock("./imageStore", () => ({ getImage, listImageIds }));

import { collectBackup } from "./backupData";
import { fromRecords, toRecords } from "./syncEngine";
import { migrate, STORAGE_SCHEMA_VERSION } from "./storage";

const defaults = {
  extras: [],
  backlog: [],
  medications: [],
  ledger: [],
  habits: [],
  goals: [],
  checks: [],
  notifs: [],
  notifLog: [],
  vitals: [],
  done: {},
  skipped: {},
  touched: [],
  taken: {},
  freq: {},
  consultState: {},
  off: {},
  remDef: {},
  __syncRecords: [],
  savedAt: 0,
};

const stripExcluded = (state) => Object.fromEntries(
  Object.entries(state).filter(([key]) =>
    !["snz", "dis", "version", "savedAt", "imagesMigrated"].includes(key),
  ),
);

describe("saved-state sync round trip", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    listImageIds.mockResolvedValue([]);
  });

  it("preserves all raw tombstone arrays and opaque sync records through backup and sync conversion", async () => {
    const extensionRecord = {
      collection: "futureCollection",
      id: "future-row",
      updatedAt: 180,
      deleted: false,
      opaque: { nested: ["retain", 2] },
    };
    const initial = {
      version: STORAGE_SCHEMA_VERSION,
      savedAt: 200,
      imagesMigrated: true,
      snz: { alarm: 1 },
      dis: { alert: 2 },
      extras: [
        { id: "task-active", updatedAt: 110, deleted: false, receiptId: null },
        { id: "task-removed", updatedAt: 111, deleted: true, receiptId: "image-removed" },
      ],
      backlog: [{ id: "backlog-removed", updatedAt: 112, deleted: true, receiptId: null }],
      medications: [
        { id: "med-active", updatedAt: 113, deleted: false },
        { id: "med-removed", updatedAt: 114, deleted: true },
      ],
      ledger: [{ id: "ledger-removed", updatedAt: 115, deleted: true }],
      habits: [{ id: "habit-removed", updatedAt: 116, deleted: true }],
      goals: [{ id: "goal-removed", updatedAt: 117, deleted: true }],
      checks: [{ id: "check-removed", list: "Tasks", updatedAt: 118, deleted: true }],
      notifs: [{ id: "notif-removed", updatedAt: 119, deleted: true }],
      notifLog: [{ id: "log-removed", updatedAt: 120, deleted: true }],
      vitals: [{ id: "vital-removed", updatedAt: 121, deleted: true }],
      done: { "task-active": "2026-12-14" },
      skipped: {},
      touched: ["task-active"],
      taken: { "med-active|2026-12-14": 1 },
      freq: { "med-active": [1, 0, 1] },
      consultState: { "med-active": { follow: true, note: "review" } },
      off: { Health: true },
      remDef: { Personal: 30 },
      shift: 15,
      restS: 22,
      restE: 6,
      baseCur: "USD",
      budget: 50,
      __syncRecords: [extensionRecord],
    };
    const reservedBase = {
      snz: initial.snz,
      dis: initial.dis,
      version: initial.version,
      savedAt: initial.savedAt,
      imagesMigrated: initial.imagesMigrated,
    };
    const completeSidecar = fromRecords(toRecords(initial), reservedBase).__syncRecords;
    const persisted = { ...initial, __syncRecords: completeSidecar };
    const reloaded = migrate(JSON.parse(JSON.stringify(persisted)), defaults);
    const backup = await collectBackup(reloaded);
    const { images, ...backupState } = backup;
    const restored = migrate(JSON.parse(JSON.stringify(backupState)), defaults);

    expect(images).toEqual({});
    expect(restored).toEqual(reloaded);
    expect(restored.__syncRecords).toEqual(persisted.__syncRecords);
    for (const key of [
      "extras", "backlog", "medications", "ledger", "habits",
      "goals", "checks", "notifs", "notifLog", "vitals",
    ]) {
      expect(restored[key]).toEqual(reloaded[key]);
    }

    const records = toRecords(restored);
    const fromSync = fromRecords(records, restored);
    expect(toRecords(fromSync)).toEqual(records);
    expect(fromSync.__syncRecords).toContainEqual(extensionRecord);
    expect(stripExcluded(fromSync)).toEqual(stripExcluded(restored));
    expect(fromSync).toMatchObject(reservedBase);
  });

});
