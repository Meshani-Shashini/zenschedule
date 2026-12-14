import { migrateShoppingItems, migrateShoppingLedger } from "./shopping";

// Increment when the saved shape changes and add a matching migration step in migrate.
export const STORAGE_SCHEMA_VERSION = 9;
const RECORD_COLLECTIONS = [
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
];

// Legacy key name; "v1" is historical and does not track the schema.
// STORAGE_SCHEMA_VERSION inside the saved object is the schema version.
export const LS_KEY = "zs_data_v1";

// Legacy security configuration key.
export const SEC_KEY = "zs_sec";
// Legacy last-active timestamp key.
export const LAST_ACTIVE_KEY = "zs_last_active";
// Legacy queued missed-reminder key.
export const MISSED_PENDING_KEY = "zs_missed_pending";

export const lsGet = (key, fallback) => {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
};

export const readJson = (key, fallback = {}) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
};

export const migrate = (saved, defaults = {}) => {
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
  const migrated = { ...saved, ...defaults };
  for (const [key, fallback] of Object.entries(defaults)) {
    const value = saved[key];
    if (Array.isArray(fallback)) migrated[key] = Array.isArray(value) ? value : fallback;
    else if (typeof fallback === "boolean") migrated[key] = typeof value === "boolean" ? value : fallback;
    else if (typeof fallback === "number") migrated[key] = typeof value === "number" && Number.isFinite(value) ? value : fallback;
    else if (typeof fallback === "string") migrated[key] = typeof value === "string" ? value : fallback;
    else if (fallback && typeof fallback === "object") {
      migrated[key] = value && typeof value === "object" && !Array.isArray(value) ? value : fallback;
    }
  }
  if (Object.prototype.hasOwnProperty.call(saved, "__syncRecords")) {
    migrated.__syncRecords = saved.__syncRecords;
  }
  const migrationUpdatedAt = Number.isFinite(saved.savedAt) && saved.savedAt > 0
    ? saved.savedAt
    : Date.now();
  for (const key of RECORD_COLLECTIONS) {
    if (!Array.isArray(migrated[key])) continue;
    migrated[key] = migrated[key].map((item) =>
      item && typeof item === "object" && !Array.isArray(item)
        ? {
          ...item,
          updatedAt: Number.isFinite(item.updatedAt) && item.updatedAt > 0
            ? item.updatedAt
            : migrationUpdatedAt,
          deleted: typeof item.deleted === "boolean" ? item.deleted : false,
        }
        : item,
    );
  }
  for (const key of ["extras", "backlog"]) {
    if (Array.isArray(migrated[key])) {
      migrated[key] = migrated[key].map((item) =>
        item && typeof item === "object" && !Array.isArray(item)
          ? { ...item, receiptId: typeof item.receiptId === "string" ? item.receiptId : null }
          : item,
      );
    }
  }
  if (Array.isArray(migrated.checks)) migrated.checks = migrateShoppingItems(migrated.checks);
  if (Array.isArray(migrated.ledger)) migrated.ledger = migrateShoppingLedger(migrated.ledger);
  migrated.imagesMigrated = saved.imagesMigrated === true;
  migrated.version = STORAGE_SCHEMA_VERSION;
  delete migrated.autoIds;
  delete migrated.autoComplete;
  if (saved.skipped && typeof saved.skipped === "object" && !Array.isArray(saved.skipped)) migrated.skipped = saved.skipped;
  else migrated.skipped = {};
  return migrated;
};
