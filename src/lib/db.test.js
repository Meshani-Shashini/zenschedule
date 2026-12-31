import { beforeEach, describe, expect, it, vi } from "vitest";

const { sqlite } = vi.hoisted(() => ({
  sqlite: {
    initWebStore: vi.fn(),
    createConnection: vi.fn(),
    open: vi.fn(),
    execute: vi.fn(),
    run: vi.fn(),
    query: vi.fn(),
    exportToJson: vi.fn(),
  },
}));

vi.mock("@capacitor/core", () => ({ Capacitor: { getPlatform: () => "ios" } }));
vi.mock("@capacitor-community/sqlite", () => ({ CapacitorSQLite: sqlite }));

import {
  DB_TABLES,
  SCHEMA,
  createUuid,
  exportDbSnapshot,
  getSyncJournalWatermark,
  initDb,
  insertRow,
  markSnapshotSynced,
} from "./db";

beforeEach(() => {
  vi.resetAllMocks();
  sqlite.query.mockResolvedValue({ values: [] });
  sqlite.run.mockResolvedValue({});
});

describe("SQLite persistence foundation", () => {
  it("defines the eight schema tables, constraints, indexes, and UUIDv4 identifiers", () => {
    expect(DB_TABLES).toHaveLength(8);
    expect(SCHEMA).toContain("FOREIGN KEY (meal_slot) REFERENCES meal_routines(meal_slot) ON UPDATE CASCADE");
    expect(SCHEMA).toContain("CREATE INDEX IF NOT EXISTS idx_med_active");
    expect(SCHEMA).toContain("CREATE INDEX IF NOT EXISTS idx_tasks_timeline");
    expect(createUuid()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  });

  it("initializes native SQLite then journals an inserted row", async () => {
    await initDb();
    expect(sqlite.createConnection).toHaveBeenCalledWith({
      database: "zenschedule",
      encrypted: false,
      mode: "no-encryption",
      readonly: false,
    });
    expect(sqlite.execute).toHaveBeenCalledWith(expect.objectContaining({
      statements: "PRAGMA foreign_keys = ON;",
      transaction: false,
    }));
    await insertRow("dynamic_tasks", "id", { id: "task-1", title: "Test" });
    expect(sqlite.run).toHaveBeenCalledWith(expect.objectContaining({
      statement: "INSERT INTO dynamic_tasks(id, title) VALUES (?, ?)",
      values: ["task-1", "Test"],
    }));
    expect(sqlite.run).toHaveBeenCalledWith(expect.objectContaining({
      statement: "INSERT INTO sync_journal(entity_table, entity_id, action, occurred_at) VALUES (?, ?, ?, ?)",
      values: ["dynamic_tasks", "task-1", "INSERT", expect.any(Number)],
    }));
  });

  it("checkpoints and exports SQLite, captures the journal watermark, and clears only exported entries", async () => {
    await initDb();
    sqlite.exportToJson.mockResolvedValue({ export: { database: "zenschedule", tables: [] } });
    expect(await exportDbSnapshot()).toEqual({ database: "zenschedule", tables: [] });
    expect(sqlite.execute).toHaveBeenCalledWith(expect.objectContaining({
      statements: "PRAGMA wal_checkpoint(FULL);",
      transaction: false,
    }));
    expect(sqlite.exportToJson).toHaveBeenCalledWith({
      database: "zenschedule",
      jsonexportmode: "full",
      encrypted: false,
    });

    sqlite.query.mockResolvedValueOnce({ values: [{ count: 3, max_seq: 42 }] });
    expect(await getSyncJournalWatermark()).toEqual({ count: 3, maxSeq: 42 });
    await markSnapshotSynced(42, 123456);
    expect(sqlite.execute).toHaveBeenLastCalledWith(expect.objectContaining({
      statements: expect.stringContaining("DELETE FROM sync_journal WHERE seq_id <= 42"),
      transaction: true,
    }));
    expect(sqlite.execute.mock.calls.at(-1)[0].statements)
      .toContain("config_value = '123456'");
  });
});
