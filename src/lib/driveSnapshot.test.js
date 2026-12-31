import { describe, expect, it } from "vitest";
import {
  createSnapshotSalt,
  decryptSnapshot,
  deriveSnapshotKey,
  encryptSnapshot,
  getSnapshotSalt,
  snapshotKeyCheck,
} from "./driveSnapshot";

describe("encrypted SQLite snapshot format", () => {
  it("compresses and encrypts the database export with a recoverable salt", async () => {
    const snapshot = { database: "zenschedule", tables: [{ name: "dynamic_tasks", values: [] }] };
    const salt = createSnapshotSalt();
    const key = await deriveSnapshotKey("a memorable recovery secret", salt);
    const bytes = await encryptSnapshot(snapshot, key, salt);

    expect(bytes.slice(0, 8)).toEqual(new TextEncoder().encode("ZSVLT001"));
    expect(getSnapshotSalt(bytes)).toEqual(salt);
    expect(new TextDecoder().decode(bytes)).not.toContain("dynamic_tasks");
    await expect(decryptSnapshot(bytes, key)).resolves.toEqual({ salt, snapshot });
  });

  it("rejects malformed envelopes and an incorrect recovery key", async () => {
    const salt = createSnapshotSalt();
    const key = new Uint8Array(32).fill(1);
    const encrypted = await encryptSnapshot({ tables: [] }, key, salt);
    const incorrectKey = new Uint8Array(32).fill(2);

    expect(() => getSnapshotSalt(new Uint8Array([1, 2, 3]))).toThrow(/invalid|incomplete/i);
    await expect(decryptSnapshot(encrypted, incorrectKey)).rejects.toThrow();
  });

  it("uses a deterministic, key-specific verifier for encrypted Drive metadata", async () => {
    const key = new Uint8Array(32).fill(7);
    const sameKey = new Uint8Array(32).fill(7);
    const otherKey = new Uint8Array(32).fill(8);
    const [proof, matchingProof, otherProof] = await Promise.all([
      snapshotKeyCheck(key),
      snapshotKeyCheck(sameKey),
      snapshotKeyCheck(otherKey),
    ]);

    expect(proof).toBe(matchingProof);
    expect(proof).not.toBe(otherProof);
  });
});
