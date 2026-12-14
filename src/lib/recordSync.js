import { decryptBackup, encryptBackup, isEncryptedBackup } from "./backupCrypto";
import { purgeState } from "./purge";
import { migrate } from "./storage";
import { fromRecords, mergeRecords, toRecords, validateRecords } from "./syncEngine";

const DAY_MS = 24 * 60 * 60 * 1000;
const RETENTION_MS = 90 * DAY_MS;
const MAX_CONFLICT_RETRIES = 3;
const LEGACY_ARRAYS = [
  "extras", "backlog", "medications", "ledger", "habits",
  "goals", "checks", "notifs", "vitals", "notifLog",
];
let syncInProgress = false;

export class ConflictError extends Error {
  constructor(message = "A concurrent conflict changed the remote record snapshot.") {
    super(message);
    this.name = "ConflictError";
    this.code = "CONFLICT";
  }
}

const emptyResult = (status, error = null, rejected = []) => ({
  status,
  pulled: 0,
  pushed: 0,
  rejected,
  clampedCount: 0,
  purged: { counts: { extras: 0, backlog: 0, medications: 0, notifLog: 0 }, imageIdsToDelete: [] },
  retries: 0,
  error,
});

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const recordKey = (record) => `${record.collection}\u0000${typeof record.id}:${String(record.id)}`;

const canonicalStringify = (value) => {
  if (Array.isArray(value)) return `[${value.map(canonicalStringify).join(",")}]`;
  if (isObject(value)) {
    return `{${Object.keys(value).sort().map((key) =>
      `${JSON.stringify(key)}:${canonicalStringify(value[key])}`,
    ).join(",")}}`;
  }
  return JSON.stringify(value);
};

const compareRecords = (left, right) => {
  if (left.updatedAt !== right.updatedAt) return left.updatedAt - right.updatedAt;
  if (left.deleted !== right.deleted) return left.deleted ? 1 : -1;
  const leftValue = canonicalStringify(left);
  const rightValue = canonicalStringify(right);
  return leftValue === rightValue ? 0 : leftValue > rightValue ? 1 : -1;
};

const recordsByKey = (records) => new Map(records.map((record) => [recordKey(record), record]));
const sameRecordSets = (left, right) => {
  const a = recordsByKey(left);
  const b = recordsByKey(right);
  return a.size === b.size && [...a].every(([key, record]) =>
    b.has(key) && canonicalStringify(record) === canonicalStringify(b.get(key)),
  );
};

const getRecordChanges = (merged, local, remote) => {
  const localByKey = recordsByKey(local);
  const remoteByKey = recordsByKey(remote);
  const pulled = merged.reduce((count, record) => {
    const localRecord = localByKey.get(recordKey(record));
    const remoteRecord = remoteByKey.get(recordKey(record));
    return count + (remoteRecord &&
      (!localRecord || compareRecords(remoteRecord, localRecord) > 0) ? 1 : 0);
  }, 0);
  const mergedByKey = recordsByKey(merged);
  const pushed = merged.reduce((count, record) => {
    const remoteRecord = remoteByKey.get(recordKey(record));
    return count + (!remoteRecord || canonicalStringify(remoteRecord) !== canonicalStringify(record) ? 1 : 0);
  }, 0) + remote.filter((record) => !mergedByKey.has(recordKey(record))).length;
  return { pulled, pushed };
};

const validateComplete = (input) => {
  const result = validateRecords(input);
  if (result.errors.length) {
    const error = new Error("The record snapshot contains invalid or over-limit records.");
    error.rejected = result.errors;
    throw error;
  }
  return result.records;
};

const stripRemoteImages = (records) => records.map((record) => {
  if (record.collection !== "tasks" && record.collection !== "ledger") return record;
  const copy = { ...record };
  delete copy.receiptId;
  delete copy.rcpt;
  delete copy.img;
  return copy;
});

const clampFutureRecords = (records, now) => {
  const limit = now + DAY_MS;
  let count = 0;
  const clamped = records.map((record) => {
    if (record.updatedAt <= limit) return record;
    count++;
    return { ...record, updatedAt: limit };
  });
  return { records: clamped, count };
};

const isLegacyBackup = (data) =>
  isObject(data) && !hasOwn(data, "format") &&
  (hasOwn(data, "version") || hasOwn(data, "savedAt") ||
    LEGACY_ARRAYS.some((key) => hasOwn(data, key)));

const legacyBackupRecords = (backup) => {
  for (const key of LEGACY_ARRAYS) {
    if (hasOwn(backup, key) && !Array.isArray(backup[key])) {
      throw new Error(`Legacy backup collection "${key}" is invalid.`);
    }
    if (Array.isArray(backup[key]) && backup[key].some((row) => !isObject(row))) {
      throw new Error(`Legacy backup collection "${key}" contains an invalid row.`);
    }
  }
  const { images, ...saved } = backup;
  const migrated = migrate(saved);
  return validateComplete(toRecords(migrated));
};

const decodeSnapshot = async ({ snapshot, passphrase, decrypt }) => {
  if (snapshot == null) {
    return { records: [], version: null, encrypted: false, legacy: false, empty: true };
  }
  if (!isObject(snapshot) || !hasOwn(snapshot, "data")) {
    throw new Error("The record transport returned an invalid snapshot.");
  }

  const encrypted = isEncryptedBackup(snapshot.data);
  let data = snapshot.data;
  if (encrypted) {
    if (!passphrase) throw new Error("A passphrase is required to read the encrypted remote snapshot.");
    data = await decrypt(data, passphrase);
  }

  if (isObject(data) && hasOwn(data, "format")) {
    if (data.format !== "zs-records" || data.v !== 1 ||
        !Array.isArray(data.records) ||
        typeof data.deviceId !== "string" || !data.deviceId ||
        !Number.isFinite(data.writtenAt) || data.writtenAt <= 0) {
      throw new Error("The remote record snapshot has an unsupported or invalid format.");
    }
    const validated = validateComplete(data.records);
    const normalized = mergeRecords([], stripRemoteImages(validated));
    return {
      records: normalized.records,
      version: snapshot.version ?? null,
      encrypted,
      legacy: false,
      empty: normalized.records.length === 0,
    };
  }

  if (!isLegacyBackup(data)) {
    throw new Error("The remote file is neither a record snapshot nor a recognized legacy backup.");
  }
  const records = legacyBackupRecords(data);
  return {
    records,
    version: snapshot.version ?? null,
    encrypted,
    legacy: true,
    empty: records.length === 0,
  };
};

const makeEnvelope = (records, deviceId, writtenAt) => ({
  format: "zs-records",
  v: 1,
  records,
  deviceId,
  writtenAt,
});

const isRecoveryRequired = (lastSyncedAt, now) =>
  !Number.isFinite(lastSyncedAt) ||
  lastSyncedAt <= 0 ||
  lastSyncedAt > now ||
  now - lastSyncedAt > RETENTION_MS;

const isConflict = (error) =>
  error?.name === "ConflictError" || error?.code === "CONFLICT" || error?.status === 412;

const calculatePurgeSummary = (purgeResult) => ({
  counts: purgeResult.purgedCounts,
  imageIdsToDelete: purgeResult.imageIdsToDelete,
});

const createError = (error, retries, rejected = [], purged = emptyResult("error").purged, clampedCount = 0) => ({
  status: "error",
  pulled: 0,
  pushed: 0,
  rejected,
  clampedCount,
  purged,
  retries,
  error: error?.message || String(error || "Record sync failed."),
});

/**
 * Synchronizes a local state snapshot with a transport whose read method returns
 * null or { data, version }, and whose write method accepts (data, expectedVersion).
 */
export const recordSync = async ({
  transport,
  localState,
  commitState,
  canSync = () => true,
  lastSyncedAt = null,
  recovery,
  deviceId = "local-device",
  passphrase = null,
  encryptRemote,
  modeChangeConfirmed = false,
  clock = Date.now,
  encrypt = encryptBackup,
  decrypt = decryptBackup,
} = {}) => {
  if (syncInProgress) return emptyResult("error", "A record sync is already running.");
  syncInProgress = true;
  let retries = 0;
  let clampedCount = 0;
  let committedPurge = emptyResult("error").purged;
  let currentState = localState;
  const clampedKeys = new Set();
  try {
    if (!transport || typeof transport.read !== "function" || typeof transport.write !== "function") {
      throw new TypeError("Record sync requires a transport with read() and write(data, expectedVersion).");
    }
    if (typeof commitState !== "function") {
      throw new TypeError("Record sync requires an async commitState(newState) callback.");
    }
    if (!isObject(localState)) throw new TypeError("Record sync requires a local state object.");
    if (typeof clock !== "function" || !Number.isFinite(clock())) {
      throw new TypeError("Record sync requires a clock that returns a finite timestamp.");
    }
    if (recovery != null && !["restore-from-remote", "reinit-remote-from-local"].includes(recovery)) {
      throw new TypeError("Unknown record sync recovery option.");
    }

    for (;;) {
      if (canSync() !== true) {
        return createError(new Error("Sync is unavailable while the app is locked or hydrating."), retries,
          [], committedPurge, clampedCount);
      }

      const currentTime = clock();
      const snapshot = await transport.read();
      if (canSync() !== true) {
        return createError(new Error("Sync is unavailable while the app is locked or hydrating."),
          retries, [], committedPurge, clampedCount);
      }
      const decoded = await decodeSnapshot({ snapshot, passphrase, decrypt });
      const remoteClamp = clampFutureRecords(decoded.records, currentTime);
      for (const record of decoded.records) {
        if (record.updatedAt > currentTime + DAY_MS) clampedKeys.add(recordKey(record));
      }
      clampedCount = clampedKeys.size;
      const remote = {
        ...decoded,
        records: remoteClamp.records,
        rawRecords: decoded.records,
      };
      if (!remote.empty && !recovery && isRecoveryRequired(lastSyncedAt, currentTime)) {
        return { ...emptyResult("recovery-required"), clampedCount };
      }

      const remoteMode = remote.encrypted;
      const targetEncrypted = encryptRemote == null ? remoteMode : encryptRemote === true;
      if (snapshot && remoteMode !== targetEncrypted && !modeChangeConfirmed) {
        throw new Error("Changing the remote encryption mode requires explicit confirmation.");
      }
      if (targetEncrypted && !passphrase) {
        throw new Error("A passphrase is required to write an encrypted remote snapshot.");
      }

      const localRecords = validateComplete(toRecords(currentState));
      let candidateRecords;
      if (recovery === "restore-from-remote") {
        if (!snapshot) throw new Error("There is no remote snapshot to restore.");
        candidateRecords = remote.records;
      } else if (recovery === "reinit-remote-from-local") {
        candidateRecords = localRecords;
      } else {
        const merged = mergeRecords(localRecords, remote.records);
        if (merged.errors.length) {
          const error = new Error("The record merge rejected invalid records.");
          error.rejected = merged.errors;
          throw error;
        }
        candidateRecords = merged.records;
      }

      const mergedClamp = clampFutureRecords(candidateRecords, currentTime);
      for (const record of candidateRecords) {
        if (record.updatedAt > currentTime + DAY_MS) clampedKeys.add(recordKey(record));
      }
      clampedCount = clampedKeys.size;
      candidateRecords = mergedClamp.records;

      const baseState = recovery === "restore-from-remote"
        ? { ...currentState, __syncRecords: [] }
        : currentState;
      const nextState = fromRecords(candidateRecords, baseState);
      const purgeResult = purgeState(nextState, {
        now: currentTime,
        lastSyncedAt,
      });
      const nextRecords = validateComplete(toRecords(purgeResult.state));
      const nextRemoteState = purgeResult.state;

      const lastChanges = recovery === "restore-from-remote"
        ? { pulled: remote.records.length, pushed: 0 }
        : recovery === "reinit-remote-from-local"
          ? { pulled: 0, pushed: nextRecords.length }
          : getRecordChanges(nextRecords, localRecords, remote.rawRecords);

      const remoteNeedsWrite = remote.legacy ||
        recovery === "reinit-remote-from-local" ||
        !sameRecordSets(nextRecords, remote.rawRecords);
      const encoded = remoteNeedsWrite
        ? (targetEncrypted
          ? await encrypt(makeEnvelope(nextRecords, deviceId, currentTime), passphrase)
          : makeEnvelope(nextRecords, deviceId, currentTime))
        : null;

      if (canSync() !== true) {
        return createError(new Error("Sync is unavailable while the app is locked or hydrating."),
          retries, [], committedPurge, clampedCount);
      }
      await commitState(nextRemoteState);
      currentState = nextRemoteState;
      committedPurge = calculatePurgeSummary(purgeResult);

      if (!remoteNeedsWrite) {
        return {
          status: "synced",
          ...lastChanges,
          rejected: [],
          clampedCount,
          purged: committedPurge,
          retries,
          error: null,
        };
      }

      try {
        if (canSync() !== true) {
          return createError(new Error("Sync is unavailable while the app is locked or hydrating."),
            retries, [], committedPurge, clampedCount);
        }
        await transport.write(encoded, remote.version);
      } catch (error) {
        if (!isConflict(error) || retries >= MAX_CONFLICT_RETRIES) {
          return createError(error, retries, error?.rejected || [], committedPurge, clampedCount);
        }
        retries++;
        continue;
      }

      const verificationSnapshot = await transport.read();
      const verified = await decodeSnapshot({
        snapshot: verificationSnapshot,
        passphrase,
        decrypt,
      });
      const verifyTime = clock();
      const futureClamped = clampFutureRecords(verified.records, verifyTime);
      for (const record of verified.records) {
        if (record.updatedAt > verifyTime + DAY_MS) clampedKeys.add(recordKey(record));
      }
      clampedCount = Math.max(clampedCount, clampedKeys.size);
      const verifiedMerge = mergeRecords(nextRecords, futureClamped.records);
      const verificationOk = sameRecordSets(verifiedMerge.records, nextRecords) &&
        futureClamped.count === 0 &&
        nextRecords.every((pushed) => {
          const stored = recordsByKey(futureClamped.records).get(recordKey(pushed));
          return stored && (
            stored.updatedAt > pushed.updatedAt ||
            (stored.updatedAt === pushed.updatedAt &&
              stored.deleted === pushed.deleted &&
              canonicalStringify(stored) === canonicalStringify(pushed))
          );
        });
      if (!verificationOk) {
        if (retries >= MAX_CONFLICT_RETRIES) {
          return createError(new ConflictError("Post-write verification failed after three retries."),
            retries, [], committedPurge, clampedCount);
        }
        retries++;
        continue;
      }

      return {
        status: "synced",
        ...lastChanges,
        rejected: [],
        clampedCount,
        purged: committedPurge,
        retries,
        error: null,
      };
    }
  } catch (error) {
    return createError(error, retries, error?.rejected || [], committedPurge, clampedCount);
  } finally {
    syncInProgress = false;
  }
};
