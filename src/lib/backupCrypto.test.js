import { describe, expect, it } from "vitest";
import { b64, unb64 } from "./security";
import { decryptBackup, encryptBackup, isEncryptedBackup } from "./backupCrypto";

describe("backupCrypto", () => {
  it("round-trips an object and keeps updatedAt outside the ciphertext", async () => {
    const data = { updatedAt: 12345, tasks: [{ id: "task-1" }] };
    const envelope = await encryptBackup(data, "correct horse");

    expect(envelope).toMatchObject({
      v: 1,
      enc: "AES-GCM-256",
      kdf: "PBKDF2-SHA256",
      iter: 600000,
      updatedAt: 12345,
    });
    await expect(decryptBackup(envelope, "correct horse")).resolves.toEqual(data);
  });

  it("reports an incorrect passphrase without exposing crypto errors", async () => {
    const envelope = await encryptBackup({ value: "private" }, "right");

    await expect(decryptBackup(envelope, "wrong")).rejects.toMatchObject({ code: "BAD_PASSPHRASE" });
  });

  it("uses a fresh salt and IV for each encryption", async () => {
    const data = { value: "same" };
    const first = await encryptBackup(data, "passphrase");
    const second = await encryptBackup(data, "passphrase");

    expect(first.salt).not.toBe(second.salt);
    expect(first.iv).not.toBe(second.iv);
    expect(first.data).not.toBe(second.data);
  });

  it("rejects tampered ciphertext", async () => {
    const envelope = await encryptBackup({ value: "private" }, "passphrase");
    const ciphertext = unb64(envelope.data);
    ciphertext[0] ^= 1;

    await expect(decryptBackup({ ...envelope, data: b64(ciphertext) }, "passphrase"))
      .rejects.toMatchObject({ code: "BAD_PASSPHRASE" });
  });

  it("detects encrypted backup envelopes", () => {
    expect(isEncryptedBackup({ v: 1, enc: "AES-GCM-256" })).toBe(true);
    expect(isEncryptedBackup({ v: 2, enc: "AES-GCM-256" })).toBe(false);
    expect(isEncryptedBackup({ v: 1 })).toBe(false);
  });
});
