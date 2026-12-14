import { afterEach, describe, expect, it, vi } from "vitest";
import { LS_KEY } from "../lib/storage";
import { createVault, isSealed } from "../lib/vault";
import { isVaultRecord, readVaultValue, writeVaultValue } from "./VaultProvider";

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
});
