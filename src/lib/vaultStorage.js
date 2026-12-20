import { LS_KEY, MISSED_PENDING_KEY } from "./storage";
import { createVault, isSealed, openVault, sealJson, unsealJson } from "./vault";
import { recoverImageVaultMigration } from "./imageStore";

export const VAULT_MIGRATION_BACKUP_KEY = "zs_data_v1_vault_migration";

export const isSealedRecord = (value) =>
  isSealed(value) &&
  !!value.meta &&
  typeof value.meta === "object" &&
  !Array.isArray(value.meta) &&
  value.meta.v === 1 &&
  typeof value.meta.salt === "string" &&
  typeof value.meta.iv === "string" &&
  typeof value.meta.wrapped === "string";

export const unlockVaultRecord = async (record, passphrase) => {
  if (!isSealedRecord(record)) throw new Error("Invalid encrypted data record.");
  const dek = await openVault(passphrase, record.meta);
  const state = await unsealJson(dek, record);
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("Encrypted application data has an invalid format.");
  }
  return { dek, state };
};

const stringifyState = (state) => {
  const serialized = JSON.stringify(state);
  if (serialized === undefined) throw new TypeError("Saved data cannot be serialized as JSON.");
  return serialized;
};

const sameJsonValue = (left, right) => stringifyState(left) === stringifyState(right);

const withoutReminderTitles = (raw) => {
  if (raw == null) return raw;
  let records;
  try {
    records = JSON.parse(raw);
  } catch {
    return "[]";
  }
  if (!Array.isArray(records)) return "[]";
  return JSON.stringify(records.map((record) => ({
    key: record?.key,
    when: record?.when,
    date: record?.date,
    minutes: record?.minutes,
    kind: record?.kind,
  })));
};

export const recoverInterruptedVaultMigration = async (storage = globalThis.localStorage) => {
  const rawMarker = storage.getItem(VAULT_MIGRATION_BACKUP_KEY);
  if (rawMarker == null) {
    let committed;
    try {
      committed = isSealedRecord(JSON.parse(storage.getItem(LS_KEY)));
    } catch {
      committed = false;
    }
    await recoverImageVaultMigration(storage, committed);
    return false;
  }
  const marker = JSON.parse(rawMarker);
  if (!marker || typeof marker !== "object"
    || !(marker.raw === null || typeof marker.raw === "string")) {
    throw new Error("The interrupted vault migration backup is invalid.");
  }
  if (marker.direction !== "disable"
    && !(marker.missedRaw === null || typeof marker.missedRaw === "string")) {
    throw new Error("The interrupted vault migration backup is invalid.");
  }
  if (marker.phase === "committed") {
    await recoverImageVaultMigration(storage, true);
    storage.removeItem(VAULT_MIGRATION_BACKUP_KEY);
    return true;
  }
  if (marker.direction === "disable") {
    await recoverImageVaultMigration(storage, false);
    if (typeof marker.raw !== "string") {
      throw new Error("The interrupted vault disable backup is invalid.");
    }
    storage.setItem(LS_KEY, marker.raw);
    storage.removeItem(VAULT_MIGRATION_BACKUP_KEY);
    return true;
  }
  await recoverImageVaultMigration(storage, false);
  if (marker.raw === null) storage.removeItem(LS_KEY);
  else storage.setItem(LS_KEY, marker.raw);
  if (marker.missedRaw === null) storage.removeItem(MISSED_PENDING_KEY);
  else storage.setItem(MISSED_PENDING_KEY, marker.missedRaw);
  storage.removeItem(VAULT_MIGRATION_BACKUP_KEY);
  return true;
};

export const createVaultStorage = ({
  storage = globalThis.localStorage,
  vault,
  getVault,
  debounceMs = 500,
} = {}) => {
  let writeQueue = Promise.resolve();
  let timer = null;
  let pendingSave = null;
  let saveVersion = 0;
  let migratedVaultActive = false;
  const waiters = [];

  const resolveVault = () => (typeof getVault === "function" ? getVault() : vault);
  const enqueue = (operation) => {
    const result = writeQueue.then(operation);
    writeQueue = result.catch(() => {});
    return result;
  };
  const settleWaiters = (throughVersion, error) => {
    let index = 0;
    while (index < waiters.length) {
      const waiter = waiters[index];
      if (waiter.version <= throughVersion) {
        waiters.splice(index, 1);
        if (error) waiter.reject(error);
        else waiter.resolve();
      } else {
        index++;
      }
    }
  };
  const readPlaintext = () => {
    const raw = storage.getItem(LS_KEY);
    if (raw == null) return null;
    const value = JSON.parse(raw);
    if (isSealedRecord(value)) {
      throw new Error("Saved data is sealed and requires an active vault.");
    }
    return value;
  };
  const savePlaintext = (state) => {
    const raw = storage.getItem(LS_KEY);
    if (raw != null) {
      let existing;
      try {
        existing = JSON.parse(raw);
      } catch {
        existing = null;
      }
      if (isSealedRecord(existing)) {
        throw new Error("Saved data is sealed and requires an active vault.");
      }
    }
    const serialized = JSON.stringify(state);
    if (serialized === undefined) throw new TypeError("Saved data cannot be serialized as JSON.");
    storage.setItem(LS_KEY, serialized);
  };
  const flushPendingSave = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    const entry = pendingSave;
    if (!entry) return Promise.resolve();
    pendingSave = null;

    const operation = enqueue(async () => {
      if (entry.version < saveVersion) return;
      const currentVault = resolveVault();
      if (currentVault && typeof currentVault.writeValue === "function") {
        await currentVault.writeValue(LS_KEY, entry.state);
      } else {
        savePlaintext(entry.state);
      }
      settleWaiters(entry.version);
    });
    operation.catch((error) => settleWaiters(entry.version, error));
    return operation;
  };
  const cancelPendingSaves = () => {
    saveVersion++;
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    pendingSave = null;
    while (waiters.length) waiters.shift().resolve();
  };
  const migrateToVault = (state, passphrase, onVerified, beforeCommit) => {
    const migration = async () => {
      const originalRaw = storage.getItem(LS_KEY);
      if (originalRaw != null) {
        let current;
        try {
          current = JSON.parse(originalRaw);
        } catch {
          current = null;
        }
        if (isSealedRecord(current)) {
          throw new Error("Saved data is already sealed.");
        }
      }
      const originalMissedRaw = storage.getItem(MISSED_PENDING_KEY);
      const { dek, meta } = await createVault(passphrase);
      const candidate = { ...await sealJson(dek, state), meta };
      const initiallyVerified = await unsealJson(dek, candidate);
      if (!sameJsonValue(initiallyVerified, state)) {
        throw new Error("Encrypted data verification failed.");
      }
      if (storage.getItem(LS_KEY) !== originalRaw) {
        throw new Error("Saved data changed during encryption. Try again.");
      }

      const candidateRaw = stringifyState(candidate);
      const marker = { raw: originalRaw, missedRaw: originalMissedRaw, phase: "preparing" };
      let imageMigration = null;
      let committed = false;
      let storedRecord;
      let verified;
      try {
        storage.setItem(VAULT_MIGRATION_BACKUP_KEY, JSON.stringify(marker));
        if (typeof beforeCommit === "function") {
          imageMigration = await beforeCommit({ dek, meta, storage });
        }
        storage.setItem(LS_KEY, candidateRaw);
        const storedRaw = storage.getItem(LS_KEY);
        if (storedRaw !== candidateRaw) {
          throw new Error("Encrypted data could not be verified after saving.");
        }
        storedRecord = JSON.parse(storedRaw);
        const restored = await unsealJson(dek, storedRecord);
        if (!sameJsonValue(restored, state)) {
          throw new Error("Saved encrypted data did not match the original state.");
        }
        verified = restored;
        if (originalMissedRaw != null) {
          try {
            storage.setItem(MISSED_PENDING_KEY, withoutReminderTitles(originalMissedRaw));
          } catch (error) {
            throw new Error(
              "Missed reminders could not be protected: " + (error.message || "storage unavailable"),
              { cause: error },
            );
          }
        }
        marker.raw = null;
        marker.missedRaw = null;
        marker.phase = "committed";
        storage.setItem(VAULT_MIGRATION_BACKUP_KEY, JSON.stringify(marker));
        committed = true;
      } catch (error) {
        let markerIsCommitted = committed;
        try {
          const currentMarker = JSON.parse(storage.getItem(VAULT_MIGRATION_BACKUP_KEY));
          markerIsCommitted = markerIsCommitted || currentMarker?.phase === "committed";
        } catch {
          markerIsCommitted = false;
        }
        if (!markerIsCommitted) {
          try {
            await recoverInterruptedVaultMigration(storage);
          } finally {
            imageMigration?.release?.();
          }
          throw error;
        }
      }

      let cleanupWarning = null;
      try {
        if (imageMigration) await imageMigration.finalize();
      } catch (error) {
        cleanupWarning = error.message || "Image backup cleanup is pending.";
      }
      try {
        storage.removeItem(VAULT_MIGRATION_BACKUP_KEY);
      } catch (error) {
        cleanupWarning = cleanupWarning || error.message || "Vault migration cleanup is pending.";
      }
      migratedVaultActive = true;
      const result = { dek, meta, record: storedRecord, state: verified, cleanupWarning };
      try {
        if (typeof onVerified === "function") onVerified(result);
      } finally {
        imageMigration?.release?.();
      }
      return result;
    };

    return flushPendingSave().then(() => enqueue(migration));
  };

    const migrateFromVault = (passphrase, onVerified, beforeCommit) => {
      const migration = async () => {
        const originalRaw = storage.getItem(LS_KEY);
        if (originalRaw == null) throw new Error("The encrypted saved data is missing.");
        let original;
        try {
          original = JSON.parse(originalRaw);
        } catch {
          throw new Error("The encrypted saved data is invalid.");
        }
        if (!isSealedRecord(original)) {
          throw new Error("Saved data is not encrypted.");
        }

        const { dek, state } = await unlockVaultRecord(original, passphrase);
        const candidateRaw = stringifyState(state);
        if (storage.getItem(LS_KEY) !== originalRaw) {
          throw new Error("Saved data changed during decryption. Try again.");
        }

        const marker = {
          raw: originalRaw,
          direction: "disable",
          phase: "preparing",
        };
        let imageMigration = null;
        let committed = false;
        try {
          storage.setItem(VAULT_MIGRATION_BACKUP_KEY, JSON.stringify(marker));
          if (typeof beforeCommit === "function") {
            imageMigration = await beforeCommit({ dek, meta: original.meta, storage });
          }
          storage.setItem(LS_KEY, candidateRaw);
          const storedRaw = storage.getItem(LS_KEY);
          if (storedRaw !== candidateRaw) {
            throw new Error("Plaintext data could not be verified after saving.");
          }
          const restored = JSON.parse(storedRaw);
          if (!sameJsonValue(restored, state)) {
            throw new Error("Saved plaintext data did not match the decrypted state.");
          }
          marker.phase = "committed";
          storage.setItem(VAULT_MIGRATION_BACKUP_KEY, JSON.stringify(marker));
          committed = true;
        } catch (error) {
          let markerIsCommitted = committed;
          try {
            const currentMarker = JSON.parse(storage.getItem(VAULT_MIGRATION_BACKUP_KEY));
            markerIsCommitted = markerIsCommitted || currentMarker?.phase === "committed";
          } catch {
            markerIsCommitted = false;
          }
          if (!markerIsCommitted) {
            try {
              await recoverInterruptedVaultMigration(storage);
            } finally {
              imageMigration?.release?.();
            }
            throw error;
          }
        }

        let cleanupWarning = null;
        try {
          if (imageMigration) await imageMigration.finalize();
        } catch (error) {
          cleanupWarning = error.message || "Image decryption cleanup is pending.";
        }
        try {
          storage.removeItem(VAULT_MIGRATION_BACKUP_KEY);
        } catch (error) {
          cleanupWarning = cleanupWarning || error.message || "Vault disable cleanup is pending.";
        }
        migratedVaultActive = false;
        const result = { state, cleanupWarning };
        try {
          if (typeof onVerified === "function") onVerified(result);
        } finally {
          imageMigration?.release?.();
        }
        return result;
      };

      return flushPendingSave().then(() => enqueue(migration));
    };

  return {
    flush: async () => {
      for (;;) {
        await flushPendingSave();
        await writeQueue;
        if (!pendingSave) return;
      }
    },
    load: async () => {
      await flushPendingSave();
      return enqueue(async () => {
        const currentVault = resolveVault();
        const value = currentVault && typeof currentVault.readValue === "function"
          ? await currentVault.readValue(LS_KEY, null)
          : readPlaintext();
        if (isSealedRecord(value)) {
          throw new Error("Saved data is sealed and requires an active vault.");
        }
        return value;
      });
    },
    save: (state) => {
      const version = ++saveVersion;
      const promise = new Promise((resolve, reject) => {
        waiters.push({ version, resolve, reject });
      });
      pendingSave = { version, state };
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        flushPendingSave().catch(() => {});
      }, debounceMs);
      return promise;
    },
    migrateToVault,
    migrateFromVault,
    writeKey: (key, value) => enqueue(() => {
      const currentVault = resolveVault();
      const storedValue = key === MISSED_PENDING_KEY && (migratedVaultActive || currentVault?.active === true)
        ? withoutReminderTitles(value)
        : value;
      storage.setItem(key, storedValue);
    }),
    removeKey: (key) => {
      if (key === LS_KEY) cancelPendingSaves();
      return enqueue(() => storage.removeItem(key));
    },
  };
};
