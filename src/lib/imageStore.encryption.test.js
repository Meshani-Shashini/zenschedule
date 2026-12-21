import { afterEach, describe, expect, it, vi } from "vitest";

const createIndexedDb = () => {
  const records = new Map();
  let failNextPutForId = null;
  const database = {
    objectStoreNames: { contains: () => true },
    createObjectStore: vi.fn(),
    transaction: () => {
      const snapshot = new Map(records);
      let pending = 0;
      let aborted = false;
      let completed = false;
      const transaction = {
        error: null,
        objectStore: () => ({
          get: (id) => requestFor((request) => {
            request.result = records.get(id) || null;
          }),
          getAllKeys: () => requestFor((request) => {
            request.result = Array.from(records.keys());
          }),
          put: (record) => requestFor((request) => {
            if (record.id === failNextPutForId) {
              failNextPutForId = null;
              request.error = new Error("simulated image write interruption");
              transaction.error = request.error;
              request.onerror?.();
              transaction.abort();
              return;
            }
            records.set(record.id, record);
            request.result = record.id;
          }),
          delete: (id) => requestFor(() => records.delete(id)),
          clear: () => requestFor(() => records.clear()),
        }),
        abort: () => {
          if (aborted) return;
          aborted = true;
          records.clear();
          snapshot.forEach((value, key) => records.set(key, value));
          queueMicrotask(() => {
            transaction.onerror?.();
            transaction.onabort?.();
          });
        },
      };

      function requestFor(operation) {
        const request = {};
        pending++;
        queueMicrotask(() => {
          if (aborted) return;
          operation(request);
          if (request.error) return;
          request.onsuccess?.();
          pending--;
          if (pending === 0 && !completed) {
            completed = true;
            queueMicrotask(() => {
              if (!aborted) transaction.oncomplete?.();
            });
          }
        });
        return request;
      }

      return transaction;
    },
  };
  const indexedDB = {
    open: () => {
      const request = {};
      queueMicrotask(() => {
        request.result = database;
        request.onupgradeneeded?.();
        request.onsuccess?.();
      });
      return request;
    },
  };
  return {
    indexedDB,
    records,
    failPutForId: (id) => { failNextPutForId = id; },
  };
};

const makeStorage = () => {
  const values = new Map();
  return {
    values,
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
};

const createKey = () => crypto.subtle.generateKey(
  { name: "AES-GCM", length: 256 },
  false,
  ["encrypt", "decrypt"],
);

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("encrypted image storage", () => {
  it("rejects non-data image URLs on writes and reads", async () => {
    const fakeDb = createIndexedDb();
    vi.stubGlobal("indexedDB", fakeDb.indexedDB);
    const { getImage, putImage } = await import("./imageStore");

    await expect(putImage("external", "https://example.com/image.png")).resolves.toBe(false);
    fakeDb.records.set("legacy-external", {
      id: "legacy-external",
      dataUrl: "https://example.com/image.png",
    });
    await expect(getImage("legacy-external")).resolves.toBeNull();
  });

  it("encrypts image records and returns null without throwing while locked", async () => {
    const fakeDb = createIndexedDb();
    vi.stubGlobal("indexedDB", fakeDb.indexedDB);
    const { getImage, putImage, setImageKeyProvider } = await import("./imageStore");
    const key = await createKey();
    const dataUrl = "data:image/png;base64,AA==";

    setImageKeyProvider(() => ({ enabled: true, key }));
    await expect(putImage("receipt-1", dataUrl)).resolves.toBe(true);
    expect(fakeDb.records.get("receipt-1")).toMatchObject({ encrypted: true });
    expect(fakeDb.records.get("receipt-1")).not.toHaveProperty("dataUrl");
    await expect(getImage("receipt-1")).resolves.toBe(dataUrl);

    setImageKeyProvider(() => ({ enabled: true, key: null }));
    await expect(getImage("receipt-1")).resolves.toBeNull();
    await expect(putImage("receipt-2", dataUrl)).resolves.toBe(false);
  });

  it("verifies staged images and preserves plaintext when migration is interrupted", async () => {
    const fakeDb = createIndexedDb();
    vi.stubGlobal("indexedDB", fakeDb.indexedDB);
    const {
      getImage,
      IMAGE_VAULT_MIGRATION_KEY,
      listImageIds,
      prepareImageVaultMigration,
      putImage,
    } = await import("./imageStore");
    const storage = makeStorage();
    const dataUrl = "data:image/jpeg;base64,BBBB";
    await expect(putImage("receipt-2", dataUrl)).resolves.toBe(true);
    const key = await createKey();

    vi.spyOn(console, "warn").mockImplementation(() => {});
    fakeDb.failPutForId("receipt-2");
    await expect(prepareImageVaultMigration(key, storage))
      .rejects.toThrow("Could not replace plaintext image receipt-2");

    await expect(getImage("receipt-2")).resolves.toBe(dataUrl);
    await expect(listImageIds()).resolves.toEqual(["receipt-2"]);
    expect(storage.getItem(IMAGE_VAULT_MIGRATION_KEY)).toBeNull();
    expect(Array.from(fakeDb.records.keys())).toEqual(["receipt-2"]);
    expect(fakeDb.records.get("receipt-2")).toHaveProperty("dataUrl", dataUrl);
  });

  it("removes plaintext migration copies only after encrypted read-back succeeds", async () => {
    const fakeDb = createIndexedDb();
    vi.stubGlobal("indexedDB", fakeDb.indexedDB);
    const {
      getImage,
      listImageIds,
      prepareImageVaultMigration,
      setImageKeyProvider,
      putImage,
    } = await import("./imageStore");
    const storage = makeStorage();
    const dataUrl = "data:image/webp;base64,CCCC";
    const key = await createKey();
    await putImage("receipt-3", dataUrl);

    const migrationPromise = prepareImageVaultMigration(key, storage);
    const queuedWrite = putImage("receipt-4", dataUrl);
    const migration = await migrationPromise;
    const backupRecord = Array.from(fakeDb.records.values()).find((record) =>
      record.id.startsWith("__zs_vault_migration__:backup:"));
    expect(backupRecord).toHaveProperty("dataUrl", dataUrl);
    expect(fakeDb.records.get("receipt-3")).toMatchObject({ encrypted: true });

    setImageKeyProvider(() => ({ enabled: true, key }));
    await expect(getImage("receipt-3")).resolves.toBe(dataUrl);
    await migration.finalize();
    migration.release();

    await expect(queuedWrite).resolves.toBe(true);
    expect(Array.from(fakeDb.records.keys())).toEqual(["receipt-3", "receipt-4"]);
    expect(fakeDb.records.get("receipt-3")).not.toHaveProperty("dataUrl");
    expect(fakeDb.records.get("receipt-4")).toMatchObject({ encrypted: true });
    await expect(listImageIds()).resolves.toEqual(["receipt-3", "receipt-4"]);
  });

  it("decrypts images back to identical plaintext records", async () => {
    const fakeDb = createIndexedDb();
    vi.stubGlobal("indexedDB", fakeDb.indexedDB);
    const {
      getImage,
      listImageIds,
      prepareImageVaultDecryption,
      prepareImageVaultMigration,
      putImage,
      setImageKeyProvider,
    } = await import("./imageStore");
    const storage = makeStorage();
    const dataUrl = "data:image/png;base64,DECRYPTME";
    const key = await createKey();
    await putImage("receipt-decrypt", dataUrl);

    const encryption = await prepareImageVaultMigration(key, storage);
    await encryption.finalize();
    encryption.release();
    setImageKeyProvider(() => ({ enabled: true, key }));
    await expect(getImage("receipt-decrypt")).resolves.toBe(dataUrl);

    const decryption = await prepareImageVaultDecryption(key, storage);
    await decryption.finalize();
    decryption.release();
    setImageKeyProvider(() => ({ enabled: false, key: null }));

    await expect(getImage("receipt-decrypt")).resolves.toBe(dataUrl);
    await expect(listImageIds()).resolves.toEqual(["receipt-decrypt"]);
    expect(fakeDb.records.get("receipt-decrypt")).toMatchObject({ dataUrl });
    expect(fakeDb.records.get("receipt-decrypt")).not.toHaveProperty("encrypted");
  });
});
