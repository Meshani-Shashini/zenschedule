const DB_NAME = "zs_images";
const DB_VERSION = 1;
const STORE_NAME = "images";

let dbPromise;
let warned = false;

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

export const putImage = (id, dataUrl) =>
  transact(
    "readwrite",
    (store) => store.put({ id, dataUrl, size: dataUrl.length, updatedAt: Date.now() }),
    () => true,
    false,
  );

export const getImage = async (id) => {
  const record = await transact("readonly", (store) => store.get(id), (request) => request.result?.dataUrl || null, null);
  return typeof record === "string" ? record : null;
};

export const deleteImage = (id) =>
  transact("readwrite", (store) => store.delete(id), () => true, false);

export const listImageIds = () =>
  transact("readonly", (store) => store.getAllKeys(), (request) => request.result, []);

export const clearImages = () =>
  transact("readwrite", (store) => store.clear(), () => true, false);
