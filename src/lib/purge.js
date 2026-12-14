const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const emptyCounts = () => ({ extras: 0, backlog: 0, medications: 0, notifLog: 0 });

const purgeRows = (rows, cutoff) => {
  if (!Array.isArray(rows)) return { rows, purged: [] };
  const purged = [];
  const retained = rows.filter((row) => {
    if (row?.deleted === true && Number.isFinite(row.updatedAt) && row.updatedAt < cutoff) {
      purged.push(row);
      return false;
    }
    return true;
  });
  return { rows: purged.length ? retained : rows, purged };
};

const removeObjectKeys = (value, ids) => {
  if (!isRecord(value) || !ids.size) return value;
  let next;
  for (const id of ids) {
    if (Object.prototype.hasOwnProperty.call(value, id)) {
      next ||= { ...value };
      delete next[id];
    }
  }
  return next || value;
};

const purgedIdsWithoutRemainingRows = (purgedRows, remainingRows) => {
  const remainingIds = new Set(
    [...(Array.isArray(remainingRows) ? remainingRows : [])]
      .filter(isRecord)
      .map((row) => String(row.id)),
  );
  return new Set(purgedRows
    .map((row) => String(row.id))
    .filter((id) => !remainingIds.has(id)));
};

export const purgeState = (rawState, { now = Date.now(), lastSyncedAt = null } = {}) => {
  if (!isRecord(rawState)) throw new TypeError("Purge state must be an object.");
  if (!Number.isFinite(now)) throw new TypeError("Purge time must be a finite timestamp.");

  const fullResyncRequired = !Number.isFinite(lastSyncedAt) ||
    lastSyncedAt <= 0 ||
    lastSyncedAt > now ||
    now - lastSyncedAt > RETENTION_MS;
  const purgedCounts = emptyCounts();
  if (fullResyncRequired) {
    return { state: rawState, purgedCounts, imageIdsToDelete: [], fullResyncRequired };
  }

  const cutoff = now - RETENTION_MS;
  const extras = purgeRows(rawState.extras, cutoff);
  const backlog = purgeRows(rawState.backlog, cutoff);
  const medications = purgeRows(rawState.medications, cutoff);
  const notifLog = purgeRows(rawState.notifLog, cutoff);
  purgedCounts.extras = extras.purged.length;
  purgedCounts.backlog = backlog.purged.length;
  purgedCounts.medications = medications.purged.length;
  purgedCounts.notifLog = notifLog.purged.length;

  const state = {
    ...rawState,
    ...(Array.isArray(rawState.extras) ? { extras: extras.rows } : {}),
    ...(Array.isArray(rawState.backlog) ? { backlog: backlog.rows } : {}),
    ...(Array.isArray(rawState.medications) ? { medications: medications.rows } : {}),
    ...(Array.isArray(rawState.notifLog) ? { notifLog: notifLog.rows } : {}),
  };

  const taskIds = purgedIdsWithoutRemainingRows(
    [...extras.purged, ...backlog.purged],
    [...(Array.isArray(state.extras) ? state.extras : []), ...(Array.isArray(state.backlog) ? state.backlog : [])],
  );
  const medicationIds = purgedIdsWithoutRemainingRows(medications.purged, state.medications);
  if (taskIds.size) {
    state.done = removeObjectKeys(rawState.done, taskIds);
    state.skipped = removeObjectKeys(rawState.skipped, taskIds);
    if (Array.isArray(rawState.touched)) {
      state.touched = rawState.touched.filter((id) => !taskIds.has(String(id)));
    }
  }
  if (medicationIds.size) {
    state.freq = removeObjectKeys(rawState.freq, medicationIds);
    state.consultState = removeObjectKeys(rawState.consultState, medicationIds);
    if (isRecord(rawState.taken)) {
      const prefixes = [...medicationIds].map((id) => id + "|");
      state.taken = Object.fromEntries(Object.entries(rawState.taken)
        .filter(([key]) => !prefixes.some((prefix) => key.startsWith(prefix))));
    }
  }

  const remainingReceiptIds = new Set(
    [...(Array.isArray(state.extras) ? state.extras : []), ...(Array.isArray(state.backlog) ? state.backlog : [])]
      .filter(isRecord)
      .map((task) => task.receiptId)
      .filter((id) => typeof id === "string" && id),
  );
  const imageIdsToDelete = [...new Set([...extras.purged, ...backlog.purged]
    .map((task) => task.receiptId)
    .filter((id) => typeof id === "string" && id && !remainingReceiptIds.has(id)))];

  return {
    state,
    purgedCounts,
    imageIdsToDelete,
    fullResyncRequired: false,
  };
};
