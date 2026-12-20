import { afterEach, describe, expect, it, vi } from "vitest";
import { LS_KEY } from "../lib/storage";
import { createVault, isSealed, sealJson } from "../lib/vault";
import {
  canAccessVaultSession,
  clearVaultSession,
  isVaultRecord,
  lockVaultSession,
  readVaultValue,
  writeVaultValue,
} from "./VaultProvider";
import { unlockVaultRecord } from "../lib/vaultStorage";

let storage;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("VaultProvider storage helpers", () => {
  it("seals values when a vault is active and keeps its metadata with the main data", async () => {
    const values = new Map();
    storage = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    };
    vi.stubGlobal("localStorage", storage);
    const { dek, meta } = await createVault("test passphrase");
    const session = { active: true, dek, meta };
    const data = { notes: "private" };

    await writeVaultValue(LS_KEY, data, session);

    const stored = JSON.parse(values.get(LS_KEY));
    expect(isVaultRecord(stored)).toBe(true);
    expect(isSealed(stored)).toBe(true);
    expect(stored).not.toHaveProperty("dek");
    await expect(readVaultValue(LS_KEY, {}, session)).resolves.toEqual(data);
  });

  it("keeps plaintext read/write behavior when there is no active vault", async () => {
    const values = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    });

    await writeVaultValue("plain-state", { count: 2 }, { active: false });

    expect(values.get("plain-state")).toBe('{"count":2}');
    await expect(readVaultValue("plain-state", null, { active: false }))
      .resolves.toEqual({ count: 2 });
  });

  it("does not mistake an ordinary object for an encrypted vault record", () => {
    expect(isVaultRecord({ version: 7, data: [] })).toBe(false);
    expect(isVaultRecord({ v: 1, iv: "iv", ct: "ct" })).toBe(false);
  });

  it("flushes before clearing the DEK and can unlock the latest saved state", async () => {
    const passphrase = "separate vault passphrase";
    const { dek, meta } = await createVault(passphrase);
    const state = { revision: 2, private: "latest" };
    const record = { ...await sealJson(dek, state), meta };
    const sessionRef = { current: { dek, meta, enabled: true } };
    const flush = vi.fn(async () => {
      expect(sessionRef.current.dek).toBe(dek);
    });

    await expect(lockVaultSession({
      sessionRef,
      flush,
      readRecord: () => record,
    })).resolves.toEqual(record);

    expect(flush).toHaveBeenCalledOnce();
    expect(sessionRef.current).toEqual({ dek: null, meta, enabled: true });
    await expect(unlockVaultRecord(record, passphrase)).resolves.toMatchObject({ state });
  });

  it("keeps the DEK in memory if flushing fails", async () => {
    const { dek, meta } = await createVault("separate vault passphrase");
    const sessionRef = { current: { dek, meta, enabled: true } };
    await expect(lockVaultSession({
      sessionRef,
      flush: async () => { throw new Error("storage unavailable"); },
      readRecord: () => null,
    })).rejects.toThrow("storage unavailable");
    expect(sessionRef.current.dek).toBe(dek);
  });

  it("clears the vault session when encryption is disabled", () => {
    const sessionRef = {
      current: { dek: { type: "key" }, meta: { v: 1 }, enabled: true },
    };

    clearVaultSession(sessionRef);

    expect(sessionRef.current).toEqual({ dek: null, meta: null, enabled: false });
  });

  it("allows Drive sync access after the vault session is disabled", () => {
    const statusRef = { current: "ready" };
    const sessionRef = { current: { dek: null, meta: null, enabled: false } };

    expect(canAccessVaultSession(statusRef, sessionRef)).toBe(true);
  });
});
