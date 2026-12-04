import { beforeEach, describe, expect, it, vi } from "vitest";

const { decryptBackup, encryptBackup, isEncryptedBackup } = vi.hoisted(() => ({
  decryptBackup: vi.fn(),
  encryptBackup: vi.fn(),
  isEncryptedBackup: vi.fn(),
}));

vi.mock("./backupCrypto", () => ({ decryptBackup, encryptBackup, isEncryptedBackup }));

import { prepareDriveBackupSync } from "./driveBackupSync";

beforeEach(() => {
  vi.resetAllMocks();
  isEncryptedBackup.mockImplementation((backup) => backup?.v === 1 && !!backup?.enc);
});

describe("prepareDriveBackupSync", () => {
  it("keeps a plain-to-plain sync unencrypted", async () => {
    const localBackup = { savedAt: 20, extras: [] };
    const remoteBackup = { savedAt: 10, extras: [] };

    await expect(prepareDriveBackupSync({ localBackup, remoteBackup })).resolves.toEqual({
      action: "upload",
      backup: localBackup,
    });
    expect(encryptBackup).not.toHaveBeenCalled();
  });

  it("asks for a passphrase before restoring a newer encrypted backup", async () => {
    const remoteBackup = { v: 1, enc: "AES-GCM-256", updatedAt: 30 };

    await expect(prepareDriveBackupSync({
      localBackup: { savedAt: 20 },
      remoteBackup,
    })).resolves.toEqual({ action: "request-passphrase", purpose: "restore" });
    expect(decryptBackup).not.toHaveBeenCalled();
  });

  it("does not upload while encryption is enabled and no passphrase is in memory", async () => {
    const result = await prepareDriveBackupSync({
      localBackup: { savedAt: 20 },
      driveEncrypt: true,
    });

    expect(result).toEqual({ action: "request-passphrase", purpose: "encrypt" });
    expect(encryptBackup).not.toHaveBeenCalled();
  });

  it("does not produce a restore when the passphrase is wrong", async () => {
    const error = Object.assign(new Error("authentication details"), { code: "BAD_PASSPHRASE" });
    decryptBackup.mockRejectedValue(error);
    const result = await prepareDriveBackupSync({
      localBackup: { savedAt: 20, extras: ["local"] },
      remoteBackup: { v: 1, enc: "AES-GCM-256", updatedAt: 30 },
      passphrase: "wrong",
    });

    expect(result).toEqual({
      action: "request-passphrase",
      purpose: "restore",
      error: "That passphrase is incorrect. Try again.",
    });
    expect(result).not.toHaveProperty("backup");
  });

  it("requires confirmation before replacing an encrypted backup with plain data", async () => {
    const localBackup = { savedAt: 30, extras: [] };
    const remoteBackup = { v: 1, enc: "AES-GCM-256", updatedAt: 20 };
    const pending = await prepareDriveBackupSync({ localBackup, remoteBackup });

    expect(pending.action).toBe("confirm-mode-change");
    expect(pending.message).toContain("encrypted Google Drive backup with an unencrypted backup");
    expect(encryptBackup).not.toHaveBeenCalled();

    await expect(prepareDriveBackupSync({
      localBackup,
      remoteBackup,
      confirmedModeChange: pending.confirmation,
    })).resolves.toEqual({ action: "upload", backup: localBackup });
  });
});
