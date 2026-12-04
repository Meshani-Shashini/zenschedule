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
  imagesMigrated: false,
};

let values;

const makeLocalStorage = () => ({
  getItem: vi.fn((key) => values.has(key) ? values.get(key) : null),
});

beforeEach(() => {
  values = new Map();
  vi.stubGlobal("localStorage", makeLocalStorage());
});

afterEach(() => {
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
    expect(migrated.imagesMigrated).toBe(false);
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
    expect(migrated.extras[0].receiptId).toBeNull();
    expect(migrated.backlog[0].receiptId).toBeNull();
    expect(migrated).not.toHaveProperty("autoIds");
    expect(migrated).not.toHaveProperty("autoComplete");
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
