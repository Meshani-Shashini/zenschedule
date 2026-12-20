export const SYNC_EXTENSION_KEY = "__syncRecords";

export const MAX_REMOTE_RECORD_BYTES = 1024 * 1024;
export const MAX_REMOTE_TOTAL_BYTES = 8 * 1024 * 1024;
export const MAX_REMOTE_RECORD_COUNT = 100_000;

const ARRAY_COLLECTIONS = [
  "medications",
  "ledger",
  "habits",
  "goals",
  "checks",
  "notifs",
  "vitals",
  "notifLog",
];
const MAP_COLLECTIONS = ["done", "skipped", "touched", "taken", "freq", "consultState", "off", "remDef"];
const SETTINGS_TYPES = {
  shift: "number",
  restS: "number",
  restE: "number",
  baseCur: "string",
  budget: "number",
  creditOpen: "number",
  creditPaid: "number",
  surplus: "number",
  mCredit: "boolean",
  hideDetailsOnLockScreen: "boolean",
  hideTaskNotesOnLockScreen: "boolean",
  fontSize: "string",
  profile: "object",
  emg: "object",
};
const RESERVED_FIELDS = new Set(["snz", "dis", "version", "savedAt", "imagesMigrated"]);
const DEVICE_LOCAL_SETTINGS = new Set(["notifOn", "autoRead", "compact", "smallText"]);
const MAP_VALUE_TYPES = {
  done: "string",
  skipped: "string",
  touched: "boolean",
  taken: "number",
  freq: "array",
  consultState: "object",
  off: "boolean",
  remDef: "number",
};

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const IMAGE_FIELDS = ["receiptId", "rcpt", "img"];
const withoutImageFields = (row) => {
  const record = { ...row };
  for (const field of IMAGE_FIELDS) delete record[field];
  return record;
};
const isValidTimestamp = (value) => Number.isFinite(value) && value > 0;
const isValidId = (value) =>
  (typeof value === "string" && value.length > 0 && value.length <= 512) ||
  (typeof value === "number" && Number.isFinite(value));
const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const recordKey = (record) => `${record.collection}\u0000${typeof record.id}:${String(record.id)}`;

const deepEqual = (left, right) => {
  if (Object.is(left, right)) return true;
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right) && left.length === right.length &&
      left.every((value, index) => deepEqual(value, right[index]));
  }
  if (!isObject(left) || !isObject(right)) return false;
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  return leftKeys.length === rightKeys.length &&
    leftKeys.every((key) => hasOwn(right, key) && deepEqual(left[key], right[key]));
};

const canonicalStringify = (value) => {
  if (Array.isArray(value)) return `[${value.map(canonicalStringify).join(",")}]`;
  if (isObject(value)) {
    return `{${Object.keys(value).sort().map((key) =>
      `${JSON.stringify(key)}:${canonicalStringify(value[key])}`,
    ).join(",")}}`;
  }
  return JSON.stringify(value);
};

const isRecordValue = (value, type) => {
  if (type === "number") return typeof value === "number" && Number.isFinite(value);
  if (type === "string" || type === "boolean") return typeof value === type;
  if (type === "array") return Array.isArray(value);
  if (type === "object") return isObject(value);
  return false;
};

const validateSchema = (record) => {
  if (!isObject(record)) return "record must be an object";
  if (typeof record.collection !== "string" || !record.collection || record.collection.length > 128) {
    return "collection must be a non-empty string of at most 128 characters";
  }
  if (!isValidId(record.id)) return "id must be a non-empty string or finite number";
  if (typeof record.id === "string" && record.id.length > 512) return "id is too long";
  if (!isValidTimestamp(record.updatedAt)) return "updatedAt must be a finite positive number";
  if (typeof record.deleted !== "boolean") return "deleted must be a boolean";

  if (record.collection === "tasks" && !["scheduled", "backlog"].includes(record.state)) {
    return 'tasks records require state "scheduled" or "backlog"';
  }
  if (MAP_COLLECTIONS.includes(record.collection)) {
    if (typeof record.id !== "string") return "map record ids must be strings";
    if (!hasOwn(record, "value")) return "map records require a value";
    if (!isRecordValue(record.value, MAP_VALUE_TYPES[record.collection])) {
      return `value has the wrong type for ${record.collection}`;
    }
  }
  if (record.collection === "settings") {
    if (typeof record.id !== "string") return "setting record ids must be strings";
    if (!hasOwn(record, "value")) return "setting records require a value";
    const expectedType = SETTINGS_TYPES[record.id];
    if (expectedType && !isRecordValue(record.value, expectedType)) {
      return `value has the wrong type for setting ${record.id}`;
    }
  }
  return null;
};

const describeIssue = (index, record, reason) => ({
  index,
  collection: typeof record?.collection === "string" ? record.collection : null,
  id: typeof record?.id === "string" || typeof record?.id === "number" ? record.id : null,
  reason,
});

export const validateRecords = (input) => {
  if (!Array.isArray(input)) {
    return {
      records: [],
      errors: [describeIssue(null, null, "records must be an array")],
    };
  }

  const records = [];
  const errors = [];
  let totalBytes = 0;
  const encoder = new TextEncoder();
  const limit = Math.min(input.length, MAX_REMOTE_RECORD_COUNT);

  for (let index = 0; index < limit; index++) {
    const record = input[index];
    try {
      const schemaError = validateSchema(record);
      if (schemaError) {
        errors.push(describeIssue(index, record, schemaError));
        continue;
      }

      const serialized = JSON.stringify(record);
      if (typeof serialized !== "string") {
        errors.push(describeIssue(index, record, "record is not JSON serializable"));
        continue;
      }
      const bytes = encoder.encode(serialized).byteLength;
      if (bytes > MAX_REMOTE_RECORD_BYTES) {
        errors.push(describeIssue(index, record, `record exceeds ${MAX_REMOTE_RECORD_BYTES} bytes`));
        continue;
      }
      if (totalBytes + bytes > MAX_REMOTE_TOTAL_BYTES) {
        errors.push(describeIssue(index, record, `record would exceed ${MAX_REMOTE_TOTAL_BYTES} total bytes`));
        continue;
      }

      totalBytes += bytes;
      records.push(record);
    } catch (error) {
      errors.push(describeIssue(index, record, error?.message || "record validation failed"));
    }
  }

  if (input.length > MAX_REMOTE_RECORD_COUNT) {
    errors.push(describeIssue(
      MAX_REMOTE_RECORD_COUNT,
      null,
      `remaining records skipped; maximum is ${MAX_REMOTE_RECORD_COUNT}`,
    ));
  }

  return { records, errors };
};

const compareRecords = (left, right) => {
  if (left.updatedAt !== right.updatedAt) return left.updatedAt - right.updatedAt;
  if (left.deleted !== right.deleted) return left.deleted ? 1 : -1;
  const leftValue = canonicalStringify(left);
  const rightValue = canonicalStringify(right);
  return leftValue === rightValue ? 0 : leftValue > rightValue ? 1 : -1;
};

const latestRecords = (records) => {
  const winners = new Map();
  for (const record of records) {
    const key = recordKey(record);
    const previous = winners.get(key);
    if (!previous || compareRecords(record, previous) > 0) winners.set(key, record);
  }
  return [...winners.values()];
};

const isKnownArrayCollection = (collection) =>
  collection === "tasks" || ARRAY_COLLECTIONS.includes(collection);
const isKnownCollection = (collection) =>
  isKnownArrayCollection(collection) || MAP_COLLECTIONS.includes(collection) || collection === "settings";
const isKnownSetting = (key) => hasOwn(SETTINGS_TYPES, key);
const nextTimestamp = (snapshotTimestamp, previous) =>
  Math.max(snapshotTimestamp, previous ? previous.updatedAt + 1 : snapshotTimestamp);

const reportIssues = (errors, onReject = (issue) => console.warn("Skipped invalid sync record", issue)) => {
  for (const error of errors) onReject(error);
};

const mapEntries = (value) =>
  value && typeof value === "object" && !Array.isArray(value) ? Object.entries(value) : [];

export const toRecords = (state = {}, { onReject } = {}) => {
  const now = Date.now();
  const snapshotTimestamp = isValidTimestamp(state.savedAt) ? state.savedAt : now;
  const sidecarResult = validateRecords(state[SYNC_EXTENSION_KEY] || []);
  reportIssues(sidecarResult.errors, onReject);
  const sidecar = latestRecords(sidecarResult.records);
  const sidecarByKey = new Map(sidecar.map((record) => [recordKey(record), record]));
  const records = [];

  const addRows = (collection, rows, stateName = null, stripImages = false) => {
    if (!Array.isArray(rows)) return;
    for (const row of rows) {
      if (!isObject(row)) continue;
      const entity = stripImages ? withoutImageFields(row) : row;
      records.push({
        ...entity,
        collection,
        ...(stateName ? { state: stateName } : {}),
        updatedAt: isValidTimestamp(row.updatedAt) ? row.updatedAt : snapshotTimestamp,
        deleted: typeof row.deleted === "boolean" ? row.deleted : false,
      });
    }
  };

  addRows("tasks", state.extras, "scheduled", true);
  addRows("tasks", state.backlog, "backlog", true);
  for (const collection of ARRAY_COLLECTIONS) {
    addRows(collection, state[collection], null, collection === "ledger");
  }

  const emitValue = (collection, id, value) => {
    const key = `${collection}\u0000string:${id}`;
    const previous = sidecarByKey.get(key);
    const unchanged = previous && previous.deleted === false && deepEqual(previous.value, value);
    records.push({
      ...(previous || {}),
      collection,
      id,
      value,
      updatedAt: unchanged ? previous.updatedAt : nextTimestamp(snapshotTimestamp, previous),
      deleted: false,
    });
  };

  for (const collection of MAP_COLLECTIONS) {
    const value = state[collection];
    if (collection === "touched") {
      if (Array.isArray(value)) for (const id of value) emitValue(collection, String(id), true);
    } else {
      for (const [id, entry] of mapEntries(value)) emitValue(collection, id, entry);
    }
  }
  for (const key of Object.keys(SETTINGS_TYPES)) {
    if (hasOwn(state, key)) emitValue("settings", key, state[key]);
  }

  const activeTaskIds = new Set([
    ...(Array.isArray(state.extras) ? state.extras : []),
    ...(Array.isArray(state.backlog) ? state.backlog : []),
  ].filter((task) => isObject(task) && task.deleted !== true).map((task) => String(task.id)));

  for (const previous of sidecar) {
    if (MAP_COLLECTIONS.includes(previous.collection)) {
      const current = previous.collection === "touched"
        ? Array.isArray(state.touched) && state.touched.map(String).includes(String(previous.id))
        : hasOwn(state[previous.collection] || {}, previous.id);
      if (current) continue;
      if (["done", "skipped", "touched"].includes(previous.collection) && !activeTaskIds.has(String(previous.id))) {
        continue;
      }
      records.push(previous.deleted
        ? previous
        : { ...previous, deleted: true, updatedAt: nextTimestamp(snapshotTimestamp, previous) });
      continue;
    }
    if (previous.collection === "settings") {
      if (DEVICE_LOCAL_SETTINGS.has(previous.id)) continue;
      if (isKnownSetting(previous.id)) {
        if (hasOwn(state, previous.id)) continue;
        records.push(previous.deleted
          ? previous
          : { ...previous, deleted: true, updatedAt: nextTimestamp(snapshotTimestamp, previous) });
      } else {
        records.push(previous);
      }
      continue;
    }
    if (!isKnownCollection(previous.collection)) records.push(previous);
  }

  return latestRecords(records);
};

export const mergeRecords = (localRecords, remoteRecords) => {
  const local = validateRecords(localRecords);
  const remote = validateRecords(remoteRecords);
  return {
    records: latestRecords([...local.records, ...remote.records]),
    errors: [...local.errors, ...remote.errors],
  };
};

const toEntity = (record, removeState = false) => {
  const { collection, ...entity } = record;
  if (removeState) delete entity.state;
  return entity;
};

const outputMap = (entries) => Object.fromEntries(entries);
const localImageFields = (sourceRows) => {
  const byId = new Map();
  for (const row of Array.isArray(sourceRows) ? sourceRows : []) {
    if (!isObject(row) || !hasOwn(row, "id")) continue;
    const fields = Object.fromEntries(IMAGE_FIELDS
      .filter((field) => hasOwn(row, field))
      .map((field) => [field, row[field]]));
    if (Object.keys(fields).length) byId.set(String(row.id), fields);
  }
  return byId;
};
const restoreLocalImageFields = (rows, imageFieldsById) => rows.map((row) => ({
  ...row,
  ...(imageFieldsById.get(String(row.id)) || {}),
}));

export const fromRecords = (input, baseState = {}, { onReject } = {}) => {
  const incoming = validateRecords(input);
  reportIssues(incoming.errors, onReject);
  if (!Array.isArray(input)) return baseState;

  const baseSidecar = validateRecords(baseState[SYNC_EXTENSION_KEY] || []);
  reportIssues(baseSidecar.errors, onReject);
  const merged = latestRecords([...baseSidecar.records, ...incoming.records]);
  const extras = [];
  const backlog = [];
  const arrays = Object.fromEntries(ARRAY_COLLECTIONS.map((collection) => [collection, []]));
  const values = Object.fromEntries(MAP_COLLECTIONS.filter((key) => key !== "touched").map((key) => [key, []]));
  const touched = [];
  const settings = [];
  const sidecar = [];
  const taskImages = localImageFields([
    ...(Array.isArray(baseState.extras) ? baseState.extras : []),
    ...(Array.isArray(baseState.backlog) ? baseState.backlog : []),
  ]);
  const ledgerImages = localImageFields(baseState.ledger);
  const activeTaskIds = new Set(merged
    .filter((record) => record.collection === "tasks" && !record.deleted)
    .map((record) => String(record.id)));

  for (const record of merged) {
    if (record.collection === "tasks") {
      (record.state === "scheduled" ? extras : backlog).push(
        withoutImageFields(toEntity(record, true)),
      );
    } else if (ARRAY_COLLECTIONS.includes(record.collection)) {
      arrays[record.collection].push(record.collection === "ledger"
        ? withoutImageFields(toEntity(record))
        : toEntity(record));
    } else if (MAP_COLLECTIONS.includes(record.collection)) {
      if (["done", "skipped", "touched"].includes(record.collection) &&
          !activeTaskIds.has(String(record.id))) continue;
      sidecar.push(record);
      if (record.deleted) continue;
      if (record.collection === "touched") touched.push(String(record.id));
      else values[record.collection].push([record.id, record.value]);
    } else if (record.collection === "settings") {
      if (DEVICE_LOCAL_SETTINGS.has(record.id)) continue;
      sidecar.push(record);
      if (isKnownSetting(record.id)) settings.push(record);
    } else {
      sidecar.push(record);
    }
  }

  const result = {
    ...baseState,
    extras: restoreLocalImageFields(extras, taskImages),
    backlog: restoreLocalImageFields(backlog, taskImages),
    ...arrays,
    ...Object.fromEntries(MAP_COLLECTIONS
      .filter((key) => key !== "touched")
      .map((key) => [key, outputMap(values[key])])),
    touched,
    [SYNC_EXTENSION_KEY]: latestRecords(sidecar),
  };
  result.ledger = restoreLocalImageFields(arrays.ledger, ledgerImages);

  for (const record of settings) {
    if (record.deleted) delete result[record.id];
    else result[record.id] = record.value;
  }

  return result;
};
