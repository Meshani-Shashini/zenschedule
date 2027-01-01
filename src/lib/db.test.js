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
  deleteRow,
  exportDbSnapshot,
  getSyncJournalWatermark,
  initDb,
  insertRow,
  markSnapshotSynced,
  updateRow,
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
    expect(SCHEMA).toContain("paid_at INTEGER");
    expect(SCHEMA).toContain("purchased_at INTEGER");
    expect(SCHEMA).toContain("previous_status_tag TEXT");
    expect(SCHEMA).toContain("pack_count INTEGER NOT NULL DEFAULT 1");
    expect(SCHEMA).toContain("notes TEXT NOT NULL DEFAULT ''");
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
      statement: "ALTER TABLE financial_ledger ADD COLUMN paid_at INTEGER",
      values: [],
    }));
    expect(sqlite.run).toHaveBeenCalledWith(expect.objectContaining({
      statement: "ALTER TABLE household_inventory ADD COLUMN pack_count INTEGER NOT NULL DEFAULT 1",
      values: [],
    }));
    expect(sqlite.run).toHaveBeenCalledWith(expect.objectContaining({
      statement: "UPDATE household_inventory SET pack_count = CAST(ROUND(CASE WHEN current_quantity > 0 THEN current_quantity ELSE 1 END) AS INTEGER)",
      values: [],
    }));
    expect(sqlite.run).toHaveBeenCalledWith(expect.objectContaining({
      statement: "ALTER TABLE household_inventory ADD COLUMN notes TEXT NOT NULL DEFAULT ''",
      values: [],
    }));
    expect(sqlite.run).toHaveBeenCalledWith(expect.objectContaining({
      statement: "ALTER TABLE household_inventory ADD COLUMN purchased_at INTEGER",
      values: [],
    }));
    expect(sqlite.run).toHaveBeenCalledWith(expect.objectContaining({
      statement: "ALTER TABLE household_inventory ADD COLUMN previous_status_tag TEXT",
      values: [],
    }));
    expect(sqlite.run).toHaveBeenCalledWith(expect.objectContaining({
      statement: "INSERT INTO dynamic_tasks(id, title) VALUES (?, ?)",
      values: ["task-1", "Test"],
    }));
    expect(sqlite.run).toHaveBeenCalledWith(expect.objectContaining({
      statement: "INSERT INTO sync_journal(entity_table, entity_id, action, occurred_at) VALUES (?, ?, ?, ?)",
      values: ["dynamic_tasks", "task-1", "INSERT", expect.any(Number)],
    }));
  });

  it("deletes a ledger row and records a DELETE journal entry", async () => {
    await initDb();
    await deleteRow("financial_ledger", "id", "ledger-1");

    expect(sqlite.run).toHaveBeenCalledWith(expect.objectContaining({
      statement: "DELETE FROM financial_ledger WHERE id = ?",
      values: ["ledger-1"],
    }));
    expect(sqlite.run).toHaveBeenCalledWith(expect.objectContaining({
      statement: "INSERT INTO sync_journal(entity_table, entity_id, action, occurred_at) VALUES (?, ?, ?, ?)",
      values: ["financial_ledger", "ledger-1", "DELETE", expect.any(Number)],
    }));
  });

  it("updates a ledger row and records an UPDATE journal entry", async () => {
    await initDb();
    await updateRow("financial_ledger", "id", "ledger-2", { is_paid: 1, paid_at: 456, updated_at: 123 });

    expect(sqlite.run).toHaveBeenCalledWith(expect.objectContaining({
      statement: "UPDATE financial_ledger SET is_paid = ?, paid_at = ?, updated_at = ? WHERE id = ?",
      values: [1, 456, 123, "ledger-2"],
    }));
    expect(sqlite.run).toHaveBeenCalledWith(expect.objectContaining({
      statement: "INSERT INTO sync_journal(entity_table, entity_id, action, occurred_at) VALUES (?, ?, ?, ?)",
      values: ["financial_ledger", "ledger-2", "UPDATE", expect.any(Number)],
    }));
  });

  it("inserts, updates, and deletes household inventory with sync journal records", async () => {
    await initDb();
    await insertRow("household_inventory", "id", {
      id: "milk",
      item_name: "Milk",
      current_quantity: 2,
      pack_count: 2,
      unit: "L",
      notes: "Need by Friday",
      category: "Groceries",
      status_tag: "LOW_STOCK",
      is_purchased_today: 0,
      updated_at: 100,
    });
    await updateRow("household_inventory", "id", "milk", {
      is_purchased_today: 1,
      status_tag: "IN_STOCK",
      purchased_at: 200,
      previous_status_tag: "LOW_STOCK",
      pack_count: 2,
      notes: "Need by Friday",
      updated_at: 200,
    });
    await deleteRow("household_inventory", "id", "milk");

    expect(sqlite.run).toHaveBeenCalledWith(expect.objectContaining({
      statement: "INSERT INTO household_inventory(id, item_name, current_quantity, pack_count, unit, notes, category, status_tag, is_purchased_today, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      values: ["milk", "Milk", 2, 2, "L", "Need by Friday", "Groceries", "LOW_STOCK", 0, 100],
    }));
    expect(sqlite.run).toHaveBeenCalledWith(expect.objectContaining({
      statement: "UPDATE household_inventory SET is_purchased_today = ?, status_tag = ?, purchased_at = ?, previous_status_tag = ?, pack_count = ?, notes = ?, updated_at = ? WHERE id = ?",
      values: [1, "IN_STOCK", 200, "LOW_STOCK", 2, "Need by Friday", 200, "milk"],
    }));
    expect(sqlite.run).toHaveBeenCalledWith(expect.objectContaining({
      statement: "DELETE FROM household_inventory WHERE id = ?",
      values: ["milk"],
    }));
    expect(sqlite.run.mock.calls.filter(([call]) =>
      call.statement === "INSERT INTO sync_journal(entity_table, entity_id, action, occurred_at) VALUES (?, ?, ?, ?)"
      && call.values[0] === "household_inventory",
    ).map(([call]) => call.values[2])).toEqual(["INSERT", "UPDATE", "DELETE"]);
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
