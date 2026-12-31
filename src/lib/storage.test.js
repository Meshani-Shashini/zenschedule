import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LS_KEY, STORAGE_SCHEMA_VERSION, lsGet, migrate, readJson } from "./storage";

const defaults = {
  tasks: [],
  notes: "",
  settings: {},
  count: 3,
  enabled: false,
  version: STORAGE_SCHEMA_VERSION,
  extras: [],
  backlog: [],
  skipped: {},
};
const recordCollectionDefaults = Object.fromEntries([
  "extras",
  "backlog",
  "medications",
  "ledger",
  "habits",
  "goals",
  "checks",
  "notifs",
  "vitals",
  "notifLog",
].map((key) => [key, []]));

let values;

const makeLocalStorage = () => ({
  getItem: vi.fn((key) => values.has(key) ? values.get(key) : null),
});

beforeEach(() => {
  values = new Map();
  vi.stubGlobal("localStorage", makeLocalStorage());
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("migrate", () => {
  it("returns an empty object for null, undefined, primitive, and array input", () => {
    // NOTE: possible bug — invalid input bypasses defaults and does not receive the schema version.
    for (const saved of [null, undefined, "old", 4, true, []]) {
      expect(migrate(saved, defaults)).toEqual({});
    }
  });

  it("fills missing fields on an old object with defaults of the configured types", () => {
    const migrated = migrate({ version: 1 }, defaults);

    expect(Array.isArray(migrated.tasks)).toBe(true);
    expect(typeof migrated.notes).toBe("string");
    expect(migrated.settings).toEqual({});
    expect(typeof migrated.count).toBe("number");
    expect(typeof migrated.enabled).toBe("boolean");
    expect(migrated.version).toBe(STORAGE_SCHEMA_VERSION);
    expect(Array.isArray(migrated.extras)).toBe(true);
    expect(Array.isArray(migrated.backlog)).toBe(true);
    expect(migrated.skipped).toEqual({});
  });

  it("preserves valid saved tasks, notes, and settings instead of defaults", () => {
    const saved = {
      version: 1,
      tasks: [{ id: "PT001", title: "Keep me" }],
      notes: "Keep these notes",
      settings: { theme: "light", custom: true },
    };

    expect(migrate(saved, defaults)).toMatchObject({
      tasks: saved.tasks,
      notes: saved.notes,
      settings: saved.settings,
    });
  });

  it("replaces values with the wrong type using the matching defaults", () => {
    const migrated = migrate({
      tasks: {},
      notes: 12,
      settings: [],
      count: Number.NaN,
      enabled: "yes",
    }, defaults);

    expect(migrated.tasks).toEqual([]);
    expect(migrated.notes).toBe("");
    expect(migrated.settings).toEqual({});
    expect(migrated.count).toBe(3);
    expect(migrated.enabled).toBe(false);
  });

  it("always sets the current schema version, including for higher and missing versions", () => {
    expect(migrate({ version: 999 }, defaults).version).toBe(STORAGE_SCHEMA_VERSION);
    expect(migrate({}, defaults).version).toBe(STORAGE_SCHEMA_VERSION);
  });

  it.each([7, 8])("migrates a schema-%i backup without changing IDs or related maps", (version) => {
    const backup = JSON.parse(JSON.stringify({
      version,
      savedAt: 500,
      extras: [{ id: "PT001" }],
      backlog: [{ id: "BK001" }],
      medications: [{ id: "med-1", name: "Medicine" }],
      ledger: [{ id: "L1", name: "Bus", amt: 10 }],
      habits: [{ id: "h1", name: "Walk" }],
      goals: [{ id: "g1", name: "Trip" }],
      checks: [{ id: "c1", text: "Task", list: "Tasks" }],
      notifs: [{ id: "N1", title: "Reminder" }],
      vitals: [{ id: "v1", type: "Pulse" }],
      notifLog: [{ id: "log-1", title: "Reminder" }],
      done: { PT001: "2026-12-01" },
      skipped: { BK001: "2026-12-02" },
      taken: { "med-1|2026-12-03": 1 },
      freq: { "med-1": [1, 0, 1] },
    }));

    const migrated = migrate(backup, { ...recordCollectionDefaults, savedAt: 0 });

    expect(migrated.version).toBe(9);
    for (const key of Object.keys(recordCollectionDefaults)) {
      expect(migrated[key][0]).toMatchObject({ updatedAt: 500, deleted: false });
    }
    expect(migrated.extras[0].id).toBe("PT001");
    expect(migrated.backlog[0].id).toBe("BK001");
    expect(migrated).toMatchObject({
      done: backup.done,
      skipped: backup.skipped,
      taken: backup.taken,
      freq: backup.freq,
    });
    expect(migrate(migrated, { ...recordCollectionDefaults, savedAt: 0 })).toEqual(migrated);
  });

  it("preserves tombstoned rows through task and collection migration", () => {
    const collections = {
      extras: [{ id: "PT001", updatedAt: 10, deleted: true, title: "Removed task" }],
      backlog: [{ id: "BK001", updatedAt: 11, deleted: true, title: "Removed backlog task" }],
      medications: [{ id: "med-1", updatedAt: 12, deleted: true }],
      ledger: [{ id: "L1", updatedAt: 13, deleted: true, amount: 10 }],
      habits: [{ id: "h1", updatedAt: 14, deleted: true }],
      goals: [{ id: "g1", updatedAt: 15, deleted: true }],
      checks: [{ id: "c1", list: "Tasks", updatedAt: 16, deleted: true }],
      notifs: [{ id: "N1", updatedAt: 17, deleted: true }],
      vitals: [{ id: "v1", updatedAt: 18, deleted: true }],
      notifLog: [{ id: "log-1", updatedAt: 19, deleted: true }],
    };

    const migrated = migrate({ ...collections, savedAt: 100 }, {
      ...recordCollectionDefaults,
      savedAt: 0,
    });

    for (const [key, [row]] of Object.entries(collections)) {
      expect(migrated[key][0]).toEqual(row);
    }
    expect(migrate(migrated, { ...recordCollectionDefaults, savedAt: 0 })).toEqual(migrated);
  });

  it("repairs malformed metadata using savedAt or one captured migration timestamp", () => {
    const savedAtMigrated = migrate({
      savedAt: 42,
      extras: [{ id: "PT001", updatedAt: 0, deleted: "yes" }],
      backlog: [{ id: "BK001", updatedAt: "42", deleted: 1 }],
      medications: [{ id: "med-1", updatedAt: -1, deleted: true }],
    }, { ...recordCollectionDefaults, savedAt: 0 });

    expect(savedAtMigrated.extras[0]).toMatchObject({ updatedAt: 42, deleted: false });
    expect(savedAtMigrated.backlog[0]).toMatchObject({ updatedAt: 42, deleted: false });
    expect(savedAtMigrated.medications[0]).toMatchObject({ updatedAt: 42, deleted: true });

    vi.spyOn(Date, "now").mockReturnValue(1234);
    const nowMigrated = migrate({
      extras: [{ id: "PT002" }],
      backlog: [{ id: "BK002" }],
      notifs: [{ id: "N2" }],
    }, { ...recordCollectionDefaults, savedAt: 0 });

    expect(nowMigrated.extras[0].updatedAt).toBe(1234);
    expect(nowMigrated.backlog[0].updatedAt).toBe(1234);
    expect(nowMigrated.notifs[0].updatedAt).toBe(1234);
    expect(Date.now).toHaveBeenCalledTimes(1);
  });

  it("defaults the lock-screen privacy setting to true and preserves valid booleans", () => {
    const privacyDefaults = {
      hideDetailsOnLockScreen: true,
      hideTaskNotesOnLockScreen: true,
    };

    expect(migrate({}, privacyDefaults).hideDetailsOnLockScreen).toBe(true);
    expect(migrate({ hideDetailsOnLockScreen: false }, privacyDefaults).hideDetailsOnLockScreen).toBe(false);
    expect(migrate({ hideDetailsOnLockScreen: "false" }, privacyDefaults).hideDetailsOnLockScreen).toBe(true);
    expect(migrate({}, privacyDefaults).hideTaskNotesOnLockScreen).toBe(true);
  });

  it("is idempotent and does not mutate the input", () => {
    const saved = {
      version: 2,
      extras: [{ id: "FI001", title: "Receipt task" }],
      backlog: [{ id: "BK001", title: "Scan task" }],
      skipped: { PT001: true },
      autoIds: true,
      autoComplete: true,
    };
    const original = structuredClone(saved);
    const migrated = migrate(saved, defaults);

    expect(saved).toEqual(original);
    expect(migrate(migrated, defaults)).toEqual(migrated);
    expect(migrated.extras[0]).not.toHaveProperty("receiptId");
    expect(migrated.backlog[0]).not.toHaveProperty("receiptId");
    expect(migrated).not.toHaveProperty("autoIds");
    expect(migrated).not.toHaveProperty("autoComplete");
  });

  it("strips legacy media payloads and references from nested saved data", () => {
    const migrated = migrate({
      extras: [{ id: "PT001", title: "Work", receipt: "data:image/jpeg;base64,abc" }],
      ledger: [{ id: "L1", imageData: "data:image/png;base64,abc" }],
      __syncRecords: { tasks: [{ id: "PT001", scanText: "old OCR", photo: "payload" }] },
    }, defaults);

    expect(migrated.extras[0]).toEqual(expect.objectContaining({ id: "PT001", title: "Work" }));
    expect(migrated.extras[0]).not.toHaveProperty("receipt");
    expect(migrated.ledger[0]).not.toHaveProperty("imageData");
    expect(migrated.__syncRecords.tasks[0]).toEqual({ id: "PT001" });
  });
});

describe("storage helpers", () => {
  it("keeps the legacy local-storage key", () => {
    // Changing this key loses user data.
    expect(LS_KEY).toBe("zs_data_v1");
  });

  it("returns the fallback for a missing key", () => {
    const fallback = { safe: true };

    expect(readJson("missing", fallback)).toBe(fallback);
    expect(lsGet("missing", "fallback")).toBe("fallback");
  });

  it("returns the fallback when stored JSON is invalid", () => {
    values.set("bad", "{not-json");

    expect(readJson("bad", { safe: true })).toEqual({ safe: true });
  });

  it("returns the fallback when localStorage.getItem throws", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); } });

    expect(readJson("key", { safe: true })).toEqual({ safe: true });
    expect(lsGet("key", "fallback")).toBe("fallback");
  });
});
