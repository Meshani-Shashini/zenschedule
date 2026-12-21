import { sealBytes, unsealBytes } from "./vault";

const DB_NAME = "zs_images";
const DB_VERSION = 1;
const STORE_NAME = "images";
export const IMAGE_VAULT_MIGRATION_KEY = "zs_images_vault_migration";
const MIGRATION_IMAGE_PREFIX = "__zs_vault_migration__:";
const IMAGE_KEY_CHANGE_EVENT = "zs-image-key-change";

let dbPromise;
let warned = false;
let imageKeyProvider = null;
let migrationWriteGate = null;
let activeImageWrites = 0;
const drainedImageWrites = [];

export const isImageDataUrl = (value) =>
  typeof value === "string" && /^data:image\/[a-z\d.+-]+;base64,/i.test(value);

const warnOnce = (error) => {
  if (warned) return;
  warned = true;
  try {
    console.warn("Image storage is unavailable:", error);
  } catch {
    // Logging must not cause storage operations to reject.
  }
};

export const hasIndexedDb = () =>
  typeof indexedDB !== "undefined" && typeof indexedDB.open === "function";

const notifyImageKeyChange = () => {
  if (typeof window === "undefined" || typeof Event === "undefined") return;
  window.dispatchEvent(new Event(IMAGE_KEY_CHANGE_EVENT));
};

export const setImageKeyProvider = (provider) => {
  imageKeyProvider = typeof provider === "function" ? provider : null;
  notifyImageKeyChange();
};

const withImageWrite = async (operation) => {
  while (migrationWriteGate) await migrationWriteGate.promise;
  activeImageWrites++;
  try {
    return await operation();
  } finally {
    activeImageWrites--;
    if (activeImageWrites === 0) {
      while (drainedImageWrites.length) drainedImageWrites.shift()();
    }
  }
};

const acquireMigrationWriteGate = async () => {
  if (migrationWriteGate) throw new Error("Image encryption migration is already in progress.");
  let releaseGate;
  const gate = { promise: new Promise((resolve) => { releaseGate = resolve; }) };
  migrationWriteGate = gate;
  if (activeImageWrites > 0) {
    await new Promise((resolve) => drainedImageWrites.push(resolve));
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (migrationWriteGate === gate) migrationWriteGate = null;
    releaseGate();
  };
};

const getImageKeyState = async () => {
  if (!imageKeyProvider) return { enabled: false, key: null };
  try {
    const provided = await imageKeyProvider();
    if (provided && typeof provided === "object" && "enabled" in provided) {
      return { enabled: provided.enabled === true, key: provided.key || null };
    }
    return { enabled: true, key: provided || null };
  } catch (error) {
    warnOnce(error);
    return { enabled: true, key: null };
  }
};

const openDatabase = () => {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    if (!hasIndexedDb()) {
      warnOnce(new Error("IndexedDB is unavailable."));
      resolve(null);
      return;
    }

    let request;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (error) {
      warnOnce(error);
      resolve(null);
      return;
    }

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      warnOnce(request.error || new Error("Could not open the image database."));
      resolve(null);
    };
    request.onblocked = () => {
      warnOnce(new Error("Opening the image database was blocked."));
      resolve(null);
    };
  });

  return dbPromise;
};

const transactBatch = async (mode, operation) => {
  try {
    const database = await openDatabase();
    if (!database) return false;
    return await new Promise((resolve) => {
      let transaction;
      let failed = false;
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      try {
        transaction = database.transaction(STORE_NAME, mode);
        operation(transaction.objectStore(STORE_NAME));
        transaction.oncomplete = () => finish(!failed);
        transaction.onerror = () => {
          failed = true;
          warnOnce(transaction.error || new Error("Image storage transaction failed."));
          finish(false);
        };
        transaction.onabort = () => {
          failed = true;
          warnOnce(transaction.error || new Error("Image storage transaction was aborted."));
          finish(false);
        };
      } catch (error) {
        warnOnce(error);
        if (transaction) {
          try { transaction.abort(); } catch {}
        }
        finish(false);
      }
    });
  } catch (error) {
    warnOnce(error);
    return false;
  }
};

const transact = async (mode, startRequest, getResult, fallback) => {
  try {
    const database = await openDatabase();
    if (!database) return fallback;

    return await new Promise((resolve) => {
      let transaction;
      let result = fallback;
      let failed = false;
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };

      try {
        transaction = database.transaction(STORE_NAME, mode);
        const request = startRequest(transaction.objectStore(STORE_NAME));
        request.onsuccess = () => {
          try {
            result = getResult(request);
          } catch (error) {
            failed = true;
            warnOnce(error);
          }
        };
        request.onerror = () => {
          failed = true;
          warnOnce(request.error || new Error("Image storage request failed."));
        };
        transaction.oncomplete = () => finish(failed ? fallback : result);
        transaction.onerror = () => {
          warnOnce(transaction.error || new Error("Image storage transaction failed."));
          finish(fallback);
        };
        transaction.onabort = () => {
          warnOnce(transaction.error || new Error("Image storage transaction was aborted."));
          finish(fallback);
        };
      } catch (error) {
        warnOnce(error);
        finish(fallback);
      }
    });
  } catch (error) {
    warnOnce(error);
    return fallback;
  }
};

const transactStrict = async (mode, startRequest, getResult) => {
  const database = await openDatabase();
  if (!database) throw new Error("Image storage is unavailable.");
  return new Promise((resolve, reject) => {
    let transaction;
    let result;
    let settled = false;
    const fail = (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };
    try {
      transaction = database.transaction(STORE_NAME, mode);
      const request = startRequest(transaction.objectStore(STORE_NAME));
      request.onsuccess = () => {
        try {
          result = getResult(request);
        } catch (error) {
          fail(error);
          try { transaction.abort(); } catch {}
        }
      };
      request.onerror = () => fail(request.error || new Error("Image storage request failed."));
      transaction.oncomplete = () => {
        if (settled) return;
        settled = true;
        resolve(result);
      };
      transaction.onerror = () => fail(transaction.error || new Error("Image storage transaction failed."));
      transaction.onabort = () => fail(transaction.error || new Error("Image storage transaction was aborted."));
    } catch (error) {
      fail(error);
    }
  });
};

const readStoredImageRecord = (id) =>
  transact("readonly", (store) => store.get(id), (request) => request.result || null, null);

const readStoredImageRecordStrict = (id) =>
  transactStrict("readonly", (store) => store.get(id), (request) => request.result || null);

const readStoredImageIdsStrict = () =>
  transactStrict("readonly", (store) => store.getAllKeys(), (request) => request.result);

const writeStoredImageRecord = (record) =>
  transact("readwrite", (store) => store.put(record), () => true, false);

const makeEncryptedImageRecord = async (id, dataUrl, key) => ({
  id,
  encrypted: true,
  box: await sealBytes(key, new TextEncoder().encode(dataUrl)),
  size: dataUrl.length,
  updatedAt: Date.now(),
});

const decodeImageRecord = async (record, key) => {
  if (!record?.encrypted) return isImageDataUrl(record?.dataUrl) ? record.dataUrl : null;
  if (!key) return null;
  const bytes = await unsealBytes(key, record.box);
  const dataUrl = new TextDecoder().decode(bytes);
  return isImageDataUrl(dataUrl) ? dataUrl : null;
};

export const putImage = (id, dataUrl) => withImageWrite(async () => {
  if (!isImageDataUrl(dataUrl)) return false;
  const keyState = await getImageKeyState();
  if (keyState.enabled && !keyState.key) return false;
  try {
    const record = keyState.key
      ? await makeEncryptedImageRecord(id, dataUrl, keyState.key)
      : { id, dataUrl, size: dataUrl.length, updatedAt: Date.now() };
    return await writeStoredImageRecord(record);
  } catch (error) {
    warnOnce(error);
    return false;
  }
});

export const getImage = async (id) => {
  const record = await readStoredImageRecord(id);
  if (!record) return null;
  const keyState = await getImageKeyState();
  if (keyState.enabled && !keyState.key) return null;
  try {
    const dataUrl = await decodeImageRecord(record, keyState.key);
    return typeof dataUrl === "string" ? dataUrl : null;
  } catch (error) {
    warnOnce(error);
    return null;
  }
};

export const deleteImage = (id) => withImageWrite(() =>
  transact("readwrite", (store) => store.delete(id), () => true, false));

export const listImageIds = async () => {
  const ids = await transact("readonly", (store) => store.getAllKeys(), (request) => request.result, []);
  return Array.isArray(ids)
    ? ids.filter((id) => typeof id === "string" && !id.startsWith(MIGRATION_IMAGE_PREFIX))
    : [];
};

export const clearImages = () => withImageWrite(() =>
  transact("readwrite", (store) => store.clear(), () => true, false));

const updateStoredImages = (records, deleteIds) =>
  transactBatch("readwrite", (store) => {
    records.forEach((record) => store.put(record));
    deleteIds.forEach((id) => store.delete(id));
  });

const migrationId = (kind) =>
  `${MIGRATION_IMAGE_PREFIX}${kind}:${Date.now().toString(36)}:${Math.random().toString(36).slice(2)}`;

const readMigrationJournal = (storage) => {
  const raw = storage.getItem(IMAGE_VAULT_MIGRATION_KEY);
  if (raw == null) return null;
  const journal = JSON.parse(raw);
  if (!journal || !Array.isArray(journal.entries) || journal.entries.some((entry) =>
    !entry || typeof entry.id !== "string" ||
    typeof entry.backupId !== "string" ||
    typeof entry.stageId !== "string")) {
    throw new Error("The interrupted image encryption migration is invalid.");
  }
  return journal;
};

export const recoverImageVaultMigration = async (storage = globalThis.localStorage, committed = false) => {
  const journal = readMigrationJournal(storage);
  if (!journal) return false;
  const reservedIds = journal.entries.flatMap(({ backupId, stageId }) => [backupId, stageId]);
  let restored = [];
  if (!committed) {
    for (const entry of journal.entries) {
      const backup = await readStoredImageRecordStrict(entry.backupId);
      if (backup) {
        restored.push({ ...backup, id: entry.id });
      } else {
        const current = await readStoredImageRecordStrict(entry.id);
        if (current?.encrypted) {
          throw new Error("An encrypted image has no plaintext migration backup.");
        }
      }
    }
  }
  if (!(await updateStoredImages(restored, reservedIds))) {
    throw new Error("Image migration recovery could not be completed.");
  }
  storage.removeItem(IMAGE_VAULT_MIGRATION_KEY);
  return true;
};

export const prepareImageVaultDecryption = async (key, storage = globalThis.localStorage) => {
  if (!key) throw new Error("The vault key is unavailable for image decryption.");
  const releaseWriteGate = await acquireMigrationWriteGate();
  const entries = [];
  const journal = { entries };
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    releaseWriteGate();
  };
  const rollback = async () => {
    try {
      return await recoverImageVaultMigration(storage, false);
    } finally {
      release();
    }
  };
  const finalize = () => recoverImageVaultMigration(storage, true);

  try {
    const database = await openDatabase();
    if (!database) throw new Error("Image storage is unavailable; image decryption could not be verified.");
    const storedIds = await readStoredImageIdsStrict();
    if (!Array.isArray(storedIds)) throw new Error("The image database returned an invalid image list.");
    const ids = storedIds.filter((id) => typeof id === "string" && !id.startsWith(MIGRATION_IMAGE_PREFIX));

    for (const id of ids) {
      const original = await readStoredImageRecordStrict(id);
      if (!original || original.encrypted !== true) continue;
      const dataUrl = await decodeImageRecord(original, key);
      if (typeof dataUrl !== "string") {
        throw new Error(`Encrypted image ${id} could not be decrypted.`);
      }
      const entry = {
        id,
        backupId: migrationId("backup"),
        stageId: migrationId("stage"),
      };
      entries.push(entry);
      storage.setItem(IMAGE_VAULT_MIGRATION_KEY, JSON.stringify(journal));
      if (!(await writeStoredImageRecord({ ...original, id: entry.backupId }))) {
        throw new Error(`Could not preserve encrypted image ${id} during decryption.`);
      }
      if (!(await writeStoredImageRecord({ id: entry.stageId, dataUrl }))) {
        throw new Error(`Could not decrypt image ${id}.`);
      }
      const stagedRecord = await readStoredImageRecordStrict(entry.stageId);
      if (stagedRecord?.dataUrl !== dataUrl) {
        throw new Error(`Decrypted image ${id} failed read-back verification.`);
      }
      if (!(await writeStoredImageRecord({ ...stagedRecord, id }))) {
        throw new Error(`Could not replace encrypted image ${id}.`);
      }
      const storedRecord = await readStoredImageRecordStrict(id);
      if (storedRecord?.dataUrl !== dataUrl || storedRecord?.encrypted === true) {
        throw new Error(`Stored decrypted image ${id} failed read-back verification.`);
      }
    }
    return { finalize, rollback, release };
  } catch (error) {
    await rollback();
    throw error;
  }
};

export const prepareImageVaultMigration = async (key, storage = globalThis.localStorage) => {
  if (!key) throw new Error("The vault key is unavailable for image encryption.");
  const releaseWriteGate = await acquireMigrationWriteGate();
  const entries = [];
  const journal = { entries };

  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    releaseWriteGate();
  };

  const rollback = async () => {
    try {
      return await recoverImageVaultMigration(storage, false);
    } finally {
      release();
    }
  };

  const finalize = () => recoverImageVaultMigration(storage, true);

  try {
    const database = await openDatabase();
    if (!database) throw new Error("Image storage is unavailable; image encryption could not be verified.");
    const storedIds = await readStoredImageIdsStrict();
    if (!Array.isArray(storedIds)) throw new Error("The image database returned an invalid image list.");
    const ids = storedIds.filter((id) => typeof id === "string" && !id.startsWith(MIGRATION_IMAGE_PREFIX));
    for (const id of ids) {
      const original = await readStoredImageRecordStrict(id);
      if (!original) continue;
      if (original.encrypted === true) {
        if (typeof await decodeImageRecord(original, key) !== "string") {
          throw new Error(`Existing encrypted image ${id} could not be verified with this vault.`);
        }
        continue;
      }
      if (typeof original.dataUrl !== "string") {
        throw new Error(`Image ${id} has an invalid plaintext record.`);
      }

      const entry = {
        id,
        backupId: migrationId("backup"),
        stageId: migrationId("stage"),
      };
      entries.push(entry);
      storage.setItem(IMAGE_VAULT_MIGRATION_KEY, JSON.stringify(journal));

      if (!(await writeStoredImageRecord({ ...original, id: entry.backupId }))) {
        throw new Error(`Could not preserve plaintext image ${id} during encryption.`);
      }
      const candidate = await makeEncryptedImageRecord(entry.stageId, original.dataUrl, key);
      if (!(await writeStoredImageRecord(candidate))) {
        throw new Error(`Could not encrypt image ${id}.`);
      }
      const stagedRecord = await readStoredImageRecordStrict(entry.stageId);
      if (await decodeImageRecord(stagedRecord, key) !== original.dataUrl) {
        throw new Error(`Encrypted image ${id} failed read-back verification.`);
      }
      if (!(await writeStoredImageRecord({ ...stagedRecord, id }))) {
        throw new Error(`Could not replace plaintext image ${id}.`);
      }
      const storedRecord = await readStoredImageRecordStrict(id);
      if (await decodeImageRecord(storedRecord, key) !== original.dataUrl) {
        throw new Error(`Stored encrypted image ${id} failed read-back verification.`);
      }
    }
    return { finalize, rollback, release };
  } catch (error) {
    await rollback();
    throw error;
  }
};
