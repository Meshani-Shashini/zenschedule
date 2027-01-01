import { Capacitor } from "@capacitor/core";
import { CapacitorSQLite } from "@capacitor-community/sqlite";

const DB_NAME = "zenschedule";
let connection = null;
let initializing = null;
let ready = false;

export const DB_TABLES = [
  "app_config",
  "meal_routines",
  "medication_schedules",
  "medication_logs",
  "dynamic_tasks",
  "household_inventory",
  "financial_ledger",
  "sync_journal",
];

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS app_config (
  config_key TEXT PRIMARY KEY,
  config_value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS meal_routines (
  meal_slot TEXT PRIMARY KEY,
  base_time TEXT NOT NULL,
  default_offset_mins INTEGER NOT NULL DEFAULT 30,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS medication_schedules (
  id TEXT PRIMARY KEY,
  medicine_name TEXT COLLATE NOCASE NOT NULL,
  form_type TEXT NOT NULL CHECK(form_type IN ('TABLET','CAPSULE','SYRUP','INJECTION','DROPS','TOPICAL','OTHER')),
  dose_amount TEXT,
  meal_slot TEXT,
  meal_relation TEXT NOT NULL CHECK(meal_relation IN ('BEFORE_MEAL','AFTER_MEAL','WITH_MEAL','INDEPENDENT')),
  calculated_time TEXT,
  current_stock REAL NOT NULL DEFAULT 0,
  refill_threshold REAL NOT NULL DEFAULT 5,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (meal_slot) REFERENCES meal_routines(meal_slot) ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_med_active ON medication_schedules(is_active, meal_slot);

CREATE TABLE IF NOT EXISTS medication_logs (
  id TEXT PRIMARY KEY,
  medication_id TEXT,
  medicine_name TEXT,
  dose_amount TEXT,
  scheduled_epoch INTEGER,
  administered_epoch INTEGER,
  status TEXT NOT NULL CHECK(status IN ('TAKEN','SKIPPED','PURGED')),
  is_archived INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (medication_id) REFERENCES medication_schedules(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_med_log_epoch ON medication_logs(scheduled_epoch, is_archived);

CREATE TABLE IF NOT EXISTS dynamic_tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  entry_type TEXT NOT NULL CHECK(entry_type IN ('TASK','APPOINTMENT','STUDY_PLAN','WORK_CALL')),
  priority TEXT NOT NULL DEFAULT 'MEDIUM' CHECK(priority IN ('LOW','MEDIUM','HIGH','CRITICAL')),
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  is_fixed_time INTEGER NOT NULL DEFAULT 0,
  start_epoch INTEGER,
  end_epoch INTEGER,
  is_completed INTEGER NOT NULL DEFAULT 0,
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  completed_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_tasks_timeline ON dynamic_tasks(start_epoch, end_epoch);
CREATE INDEX IF NOT EXISTS idx_tasks_archive ON dynamic_tasks(is_archived, is_completed);

CREATE TABLE IF NOT EXISTS household_inventory (
  id TEXT PRIMARY KEY,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Groceries',
  current_quantity REAL NOT NULL DEFAULT 0,
  pack_count INTEGER NOT NULL DEFAULT 1,
  reorder_threshold REAL NOT NULL DEFAULT 1,
  unit TEXT NOT NULL DEFAULT 'units',
  notes TEXT NOT NULL DEFAULT '',
  status_tag TEXT NOT NULL DEFAULT 'IN_STOCK' CHECK(status_tag IN ('LOW_STOCK','IN_STOCK','PURCHASED')),
  is_purchased_today INTEGER NOT NULL DEFAULT 0,
  purchased_at INTEGER,
  previous_status_tag TEXT,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS financial_ledger (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  amount REAL NOT NULL,
  flow_type TEXT NOT NULL CHECK(flow_type IN ('INCOME','EXPENSE','CREDIT_PAYMENT','BILL','RECEIVABLE','PAYABLE')),
  due_epoch INTEGER,
  remind_days_early INTEGER NOT NULL DEFAULT 3,
  is_paid INTEGER NOT NULL DEFAULT 0,
  paid_at INTEGER,
  is_archived INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_journal (
  seq_id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_table TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK(action IN ('INSERT','UPDATE','DELETE')),
  occurred_at INTEGER NOT NULL
);
`;

export const createUuid = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
  return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10).join("")}`;
};

export const initDb = async () => {
  if (ready) return connection;
  if (initializing) return initializing;
  initializing = (async () => {
    const platform = Capacitor.getPlatform();
    if (platform === "web") await CapacitorSQLite.initWebStore();
    await CapacitorSQLite.createConnection({ database: DB_NAME, encrypted: false, mode: "no-encryption", readonly: false });
    await CapacitorSQLite.open({ database: DB_NAME, readonly: false });
    connection = CapacitorSQLite;
    await CapacitorSQLite.execute({ database: DB_NAME, transaction: false, statements: "PRAGMA foreign_keys = ON;" });
    await CapacitorSQLite.execute({ database: DB_NAME, transaction: true, statements: SCHEMA });
    await ensureFinancialLedgerPaidAtColumn();
    await ensureHouseholdInventoryColumns();
    ready = true;
    await seedDefaults();
    await migrateLegacyStorage();
    return connection;
  })().catch((error) => {
    ready = false;
    initializing = null;
    connection = null;
    throw error;
  });
  return initializing;
};

const runReady = async (statement, values = []) =>
  connection.run({ database: DB_NAME, statement, values, transaction: true });

const queryReady = async (statement, values = []) => {
  const result = await connection.query({ database: DB_NAME, statement, values });
  return result.values || [];
};

const ensureFinancialLedgerPaidAtColumn = async () => {
  const columns = await queryReady("PRAGMA table_info(financial_ledger)");
  if (!columns.some((column) => column.name === "paid_at")) {
    await runReady("ALTER TABLE financial_ledger ADD COLUMN paid_at INTEGER");
  }
};

const ensureHouseholdInventoryColumns = async () => {
  const columns = await queryReady("PRAGMA table_info(household_inventory)");
  if (!columns.some((column) => column.name === "pack_count")) {
    await runReady("ALTER TABLE household_inventory ADD COLUMN pack_count INTEGER NOT NULL DEFAULT 1");
    await runReady("UPDATE household_inventory SET pack_count = CAST(ROUND(CASE WHEN current_quantity > 0 THEN current_quantity ELSE 1 END) AS INTEGER)");
  }
  if (!columns.some((column) => column.name === "notes")) {
    await runReady("ALTER TABLE household_inventory ADD COLUMN notes TEXT NOT NULL DEFAULT ''");
  }
  if (!columns.some((column) => column.name === "purchased_at")) {
    await runReady("ALTER TABLE household_inventory ADD COLUMN purchased_at INTEGER");
  }
  if (!columns.some((column) => column.name === "previous_status_tag")) {
    await runReady("ALTER TABLE household_inventory ADD COLUMN previous_status_tag TEXT");
  }
};

export const execute = async (statements, transaction = true) => {
  await initDb();
  return connection.execute({ database: DB_NAME, transaction, statements });
};

export const exportDbSnapshot = async () => {
  await initDb();
  await execute("PRAGMA wal_checkpoint(FULL);", false);
  const result = await CapacitorSQLite.exportToJson({
    database: DB_NAME,
    jsonexportmode: "full",
    encrypted: false,
  });
  if (!result?.export) throw new Error("SQLite did not return a database snapshot.");
  return result.export;
};

export const getSyncJournalWatermark = async () => {
  const [row] = await query(
    "SELECT COUNT(*) AS count, COALESCE(MAX(seq_id), 0) AS max_seq FROM sync_journal",
  );
  return { count: Number(row?.count || 0), maxSeq: Number(row?.max_seq || 0) };
};

export const markSnapshotSynced = async (maxSeq, syncedAt) => {
  if (!Number.isSafeInteger(maxSeq) || maxSeq < 0 || !Number.isSafeInteger(syncedAt) || syncedAt < 0) {
    throw new TypeError("Invalid Drive snapshot sync marker.");
  }
  await execute(
    `DELETE FROM sync_journal WHERE seq_id <= ${maxSeq};
     UPDATE app_config SET config_value = '${syncedAt}', updated_at = ${syncedAt}
     WHERE config_key = 'drive_last_sync_epoch';`,
    true,
  );
};

export const run = async (statement, values = []) => {
  if (!ready) await initDb();
  return runReady(statement, values);
};

export const query = async (statement, values = []) => {
  if (!ready) await initDb();
  return queryReady(statement, values);
};

export const seedDefaults = async () => {
  const now = Date.now();
  const configs = [
    ["completion_policy", "PROMPT"],
    ["work_hours_start", "09:00"],
    ["work_hours_end", "18:00"],
    ["drive_last_sync_epoch", "0"],
  ];
  for (const [key, value] of configs) {
    await runReady("INSERT OR IGNORE INTO app_config(config_key, config_value, updated_at) VALUES (?, ?, ?)", [key, value, now]);
  }
  const meals = [
    ["BREAKFAST", "08:00", 30],
    ["LUNCH", "13:00", 30],
    ["DINNER", "19:30", 30],
    ["BEDTIME", "22:30", 0],
  ];
  for (const [slot, time, offset] of meals) {
    await runReady("INSERT OR IGNORE INTO meal_routines(meal_slot, base_time, default_offset_mins, updated_at) VALUES (?, ?, ?, ?)", [slot, time, offset, now]);
  }
};

export const journalChange = async (entityTable, entityId, action) => {
  if (!["INSERT", "UPDATE", "DELETE"].includes(action)) throw new TypeError("Invalid sync journal action.");
  await run("INSERT INTO sync_journal(entity_table, entity_id, action, occurred_at) VALUES (?, ?, ?, ?)", [entityTable, String(entityId), action, Date.now()]);
};

export const insertRow = async (table, idColumn, row) => {
  if (!DB_TABLES.includes(table) || table === "sync_journal") throw new Error("Invalid repository table.");
  const id = row[idColumn] || createUuid();
  const values = { ...row, [idColumn]: id };
  const columns = Object.keys(values);
  await run(`INSERT INTO ${table}(${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`, columns.map((column) => values[column]));
  await journalChange(table, id, "INSERT");
  return id;
};

export const updateRow = async (table, idColumn, id, changes) => {
  if (!DB_TABLES.includes(table) || table === "sync_journal") throw new Error("Invalid repository table.");
  const columns = Object.keys(changes);
  if (!columns.length) return;
  await run(`UPDATE ${table} SET ${columns.map((column) => `${column} = ?`).join(", ")} WHERE ${idColumn} = ?`, [...columns.map((column) => changes[column]), id]);
  await journalChange(table, id, "UPDATE");
};

export const deleteRow = async (table, idColumn, id) => {
  if (!DB_TABLES.includes(table) || table === "sync_journal") throw new Error("Invalid repository table.");
  await run(`DELETE FROM ${table} WHERE ${idColumn} = ?`, [id]);
  await journalChange(table, id, "DELETE");
};

const removeImages = (value) => {
  if (Array.isArray(value)) return value.map(removeImages);
  if (!value || typeof value !== "object") return value;
  const next = {};
  for (const [key, item] of Object.entries(value)) {
    if (/image|receipt|photo|scan|tombstone/i.test(key)) continue;
    next[key] = removeImages(item);
  }
  return next;
};

export const migrateLegacyStorage = async () => {
  let raw;
  try {
    raw = localStorage.getItem("zs_data_v1");
  } catch {
    return { migrated: false };
  }
  if (!raw) return { migrated: false };
  let saved;
  try {
    saved = removeImages(JSON.parse(raw));
  } catch {
    return { migrated: false };
  }
  const marker = await queryReady("SELECT config_value FROM app_config WHERE config_key = 'legacy_migration_done'");
  if (marker.length) return { migrated: false };

  const now = Date.now();
  const tasks = Array.isArray(saved.extras) ? saved.extras : [];
  for (const task of tasks) {
    if (!task || task.deleted) continue;
    await insertRow("dynamic_tasks", "id", {
      id: typeof task.id === "string" && task.id ? task.id : createUuid(),
      title: String(task.title || task.name || "Untitled"),
      entry_type: "TASK",
      priority: ["LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(task.priority) ? task.priority : "MEDIUM",
      duration_minutes: Number.isFinite(task.duration) ? task.duration : 30,
      is_fixed_time: task.fixed ? 1 : 0,
      start_epoch: Number.isFinite(task.start) ? task.start : null,
      end_epoch: Number.isFinite(task.end) ? task.end : null,
      is_completed: task.done ? 1 : 0,
      is_archived: 0,
      created_at: now,
      completed_at: task.done ? now : null,
    });
  }
  for (const medication of Array.isArray(saved.medications) ? saved.medications : []) {
    if (!medication || medication.deleted) continue;
    await insertRow("medication_schedules", "id", {
      id: typeof medication.id === "string" && medication.id ? medication.id : createUuid(),
      medicine_name: String(medication.name || "Medication"),
      form_type: ["TABLET", "CAPSULE", "SYRUP", "INJECTION", "DROPS", "TOPICAL", "OTHER"].includes(medication.form) ? medication.form : "TABLET",
      dose_amount: medication.dose ? String(medication.dose) : null,
      meal_slot: null,
      meal_relation: "INDEPENDENT",
      calculated_time: null,
      current_stock: Number.isFinite(medication.stock)
        ? medication.stock
        : Math.max(0, (Number(medication.total) || 0) - (Number(medication.day) || 0)),
      refill_threshold: Number.isFinite(medication.refillAt) ? medication.refillAt : 5,
      is_active: 1,
      created_at: now,
      updated_at: now,
    });
  }
  for (const item of Array.isArray(saved.checks) ? saved.checks : []) {
    if (!item || item.deleted) continue;
    await insertRow("household_inventory", "id", {
      id: typeof item.id === "string" && item.id ? item.id : createUuid(),
      item_name: String(item.title || item.name || "Item"),
      category: String(item.category || "Groceries"),
      current_quantity: Number.isFinite(item.qty) ? item.qty : 0,
      pack_count: Number.isSafeInteger(item.pack_count) && item.pack_count > 0
        ? item.pack_count
        : Math.max(1, Math.round(Number(item.qty) || 1)),
      reorder_threshold: 1,
      unit: String(item.unit || "units"),
      notes: String(item.notes || ""),
      status_tag: "IN_STOCK",
      is_purchased_today: 0,
      updated_at: now,
    });
  }
  for (const entry of Array.isArray(saved.ledger) ? saved.ledger : []) {
    if (!entry || entry.deleted) continue;
    await insertRow("financial_ledger", "id", {
      id: typeof entry.id === "string" && entry.id ? entry.id : createUuid(),
      title: String(entry.title || entry.name || "Entry"),
      amount: Number.isFinite(entry.amount) ? entry.amount : 0,
      flow_type: ["INCOME", "EXPENSE", "CREDIT_PAYMENT", "BILL", "RECEIVABLE", "PAYABLE"].includes(entry.type) ? entry.type : "EXPENSE",
      due_epoch: Number.isFinite(entry.due) ? entry.due : null,
      remind_days_early: 3,
      is_paid: entry.paid ? 1 : 0,
      paid_at: Number.isFinite(entry.paid_at) ? entry.paid_at : null,
      is_archived: 0,
      updated_at: now,
    });
  }
  await runReady("INSERT OR REPLACE INTO app_config(config_key, config_value, updated_at) VALUES ('legacy_migration_done', '1', ?)", [now]);
  return { migrated: true };
};
