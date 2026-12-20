import { afterEach, describe, expect, it, vi } from "vitest";
import { LS_KEY, MISSED_PENDING_KEY } from "./storage";
import {
  createVaultStorage,
  isSealedRecord,
  unlockVaultRecord,
  VAULT_MIGRATION_BACKUP_KEY,
} from "./vaultStorage";

const makeStorage = () => {
  const values = new Map();
  return {
    values,
    getItem: vi.fn((key) => (values.has(key) ? values.get(key) : null)),
    setItem: vi.fn((key, value) => values.set(key, String(value))),
    removeItem: vi.fn((key) => values.delete(key)),
  };
};

afterEach(() => {
  vi.useRealTimers();
});

describe("vault storage adapter", () => {
  it("serializes saves and ensures an older in-flight write cannot overwrite a newer save", async () => {
    vi.useFakeTimers();
    const storage = makeStorage();
    let releaseFirstWrite;
    const firstWrite = new Promise((resolve) => { releaseFirstWrite = resolve; });
    let activeWrites = 0;
    let maximumActiveWrites = 0;
    const vault = {
      writeValue: vi.fn(async (key, state) => {
        activeWrites++;
        maximumActiveWrites = Math.max(maximumActiveWrites, activeWrites);
        if (state.revision === 1) await firstWrite;
        storage.setItem(key, JSON.stringify(state));
        activeWrites--;
      }),
    };
    const adapter = createVaultStorage({ storage, vault });

    const olderSave = adapter.save({ revision: 1 });
    await vi.advanceTimersByTimeAsync(500);
    expect(vault.writeValue).toHaveBeenCalledTimes(1);

    const newerSave = adapter.save({ revision: 2 });
    await vi.advanceTimersByTimeAsync(500);
    expect(vault.writeValue).toHaveBeenCalledTimes(1);

    releaseFirstWrite();
    await Promise.all([olderSave, newerSave]);

    expect(maximumActiveWrites).toBe(1);
    expect(storage.values.get(LS_KEY)).toBe(JSON.stringify({ revision: 2 }));
  });

  it("debounces and preserves the exact plaintext JSON representation without a vault", async () => {
    vi.useFakeTimers();
    const storage = makeStorage();
    const adapter = createVaultStorage({ storage });
    const state = { version: 9, extras: [{ id: "task-1", title: "Keep format" }] };

    const firstSave = adapter.save({ revision: 1 });
    const latestSave = adapter.save(state);
    await vi.advanceTimersByTimeAsync(499);
    expect(storage.setItem).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await Promise.all([firstSave, latestSave]);

    expect(storage.setItem).toHaveBeenCalledTimes(1);
    expect(storage.setItem).toHaveBeenCalledWith(LS_KEY, JSON.stringify(state));
    await expect(adapter.load()).resolves.toEqual(state);
  });

  it("flushes a pending debounced save immediately before a vault lock", async () => {
    vi.useFakeTimers();
    const storage = makeStorage();
    const adapter = createVaultStorage({ storage });
    const state = { revision: 3, extras: [{ id: "latest" }] };

    const pending = adapter.save(state);
    await adapter.flush();
    await pending;

    expect(storage.values.get(LS_KEY)).toBe(JSON.stringify(state));
    expect(vi.getTimerCount()).toBe(0);
  });

  it("detects sealed vault records and does not load them as plaintext state", async () => {
    const storage = makeStorage();
    const record = {
      v: 1,
      iv: "iv",
      ct: "ciphertext",
      meta: { v: 1, salt: "salt", iv: "meta-iv", wrapped: "wrapped-key" },
    };
    storage.values.set(LS_KEY, JSON.stringify(record));
    const adapter = createVaultStorage({ storage });

    expect(isSealedRecord(record)).toBe(true);
    await expect(adapter.load()).rejects.toThrow("requires an active vault");
  });

  it("round-trips an encrypted migration before committing the sealed record", async () => {
    vi.useFakeTimers();
    const storage = makeStorage();
    const state = { version: 9, extras: [{ id: "task-1", title: "Private task" }] };
    storage.values.set(LS_KEY, JSON.stringify(state));
    storage.values.set(MISSED_PENDING_KEY, JSON.stringify([{
      key: "task-1-2026-12-14",
      when: 123,
      title: "Private reminder title",
      body: "Private reminder details",
      kind: "Task",
    }]));
    const adapter = createVaultStorage({ storage });

    const result = await adapter.migrateToVault(state, "separate vault passphrase");

    expect(isSealedRecord(result.record)).toBe(true);
    expect(storage.values.has(VAULT_MIGRATION_BACKUP_KEY)).toBe(false);
    expect(storage.values.get(LS_KEY)).not.toBe(JSON.stringify(state));
    expect(JSON.parse(storage.values.get(MISSED_PENDING_KEY))).toEqual([{
      key: "task-1-2026-12-14",
      when: 123,
      kind: "Task",
    }]);
    await expect(unlockVaultRecord(result.record, "separate vault passphrase"))
      .resolves.toMatchObject({ state });
  });

  it("restores the original plaintext if the sealed-record switch is interrupted", async () => {
    const storage = makeStorage();
    const state = { version: 9, extras: [{ id: "task-1", title: "Still safe" }] };
    const originalRaw = JSON.stringify(state);
    storage.values.set(LS_KEY, originalRaw);
    const setItem = storage.setItem;
    let interruptSwitch = true;
    storage.setItem = vi.fn((key, value) => {
      if (key === LS_KEY && value !== originalRaw && interruptSwitch) {
        interruptSwitch = false;
        throw new Error("simulated interrupted write");
      }
      setItem(key, value);
    });
    const adapter = createVaultStorage({ storage });

    await expect(adapter.migrateToVault(state, "separate vault passphrase"))
      .rejects.toThrow("simulated interrupted write");

    expect(storage.values.get(LS_KEY)).toBe(originalRaw);
    expect(storage.values.has(VAULT_MIGRATION_BACKUP_KEY)).toBe(false);
  });

  it("leaves stored data untouched when the vault passphrase is wrong", async () => {
    const storage = makeStorage();
    const state = { version: 9, extras: [{ id: "task-1", title: "Do not replace" }] };
    storage.values.set(LS_KEY, JSON.stringify(state));
    const adapter = createVaultStorage({ storage });
    const { record } = await adapter.migrateToVault(state, "correct vault passphrase");
    const storedRecord = storage.values.get(LS_KEY);

    await expect(unlockVaultRecord(record, "wrong vault passphrase")).rejects.toThrow();

    expect(storage.values.get(LS_KEY)).toBe(storedRecord);
  });

  it("leaves encrypted data untouched when disabling with the wrong passphrase", async () => {
    const storage = makeStorage();
    const state = { version: 9, extras: [{ id: "task-1", title: "Encrypted state" }] };
    storage.values.set(LS_KEY, JSON.stringify(state));
    const adapter = createVaultStorage({ storage });
    await adapter.migrateToVault(state, "correct passphrase");
    const sealedRaw = storage.values.get(LS_KEY);

    await expect(adapter.migrateFromVault("wrong passphrase")).rejects.toThrow();

    expect(storage.values.get(LS_KEY)).toBe(sealedRaw);
    expect(isSealedRecord(JSON.parse(storage.values.get(LS_KEY)))).toBe(true);
  });

  it("disables encryption and returns the identical plaintext state", async () => {
    const storage = makeStorage();
    const state = {
      version: 9,
      extras: [{ id: "task-1", title: "Private task", updatedAt: 123 }],
      settings: { theme: "oled" },
    };
    storage.values.set(LS_KEY, JSON.stringify(state));
    const adapter = createVaultStorage({ storage });
    await adapter.migrateToVault(state, "correct passphrase");

    await expect(adapter.migrateFromVault("correct passphrase")).resolves.toMatchObject({ state });

    expect(JSON.parse(storage.values.get(LS_KEY))).toEqual(state);
    expect(isSealedRecord(JSON.parse(storage.values.get(LS_KEY)))).toBe(false);
    await expect(adapter.load()).resolves.toEqual(state);
  });

  it("recovers the sealed record when disabling is interrupted", async () => {
    const storage = makeStorage();
    const state = { version: 9, extras: [{ id: "task-1", title: "Recover me" }] };
    storage.values.set(LS_KEY, JSON.stringify(state));
    const adapter = createVaultStorage({ storage });
    await adapter.migrateToVault(state, "correct passphrase");
    const sealedRaw = storage.values.get(LS_KEY);
    const setItem = storage.setItem;
    let interrupted = true;
    storage.setItem = vi.fn((key, value) => {
      if (key === LS_KEY && value !== sealedRaw && interrupted) {
        interrupted = false;
        throw new Error("simulated interrupted disable");
      }
      setItem(key, value);
    });

    await expect(adapter.migrateFromVault("correct passphrase"))
      .rejects.toThrow("simulated interrupted disable");

    expect(storage.values.get(LS_KEY)).toBe(sealedRaw);
    expect(storage.values.has(VAULT_MIGRATION_BACKUP_KEY)).toBe(false);
  });

  it("omits missed-reminder titles from auxiliary storage while the vault is active", async () => {
    const storage = makeStorage();
    const adapter = createVaultStorage({ storage, vault: { active: true } });
    const reminders = [{
      key: "task-1-2026-12-14",
      when: 123,
      title: "Private reminder title",
      body: "Private reminder details",
      kind: "Task",
    }];

    await adapter.writeKey(MISSED_PENDING_KEY, JSON.stringify(reminders));

    expect(JSON.parse(storage.values.get(MISSED_PENDING_KEY))).toEqual([{
      key: reminders[0].key,
      when: reminders[0].when,
      kind: reminders[0].kind,
    }]);
  });
});
