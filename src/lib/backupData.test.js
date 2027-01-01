import { beforeEach, describe, expect, it, vi } from "vitest";

import { collectBackup, MAX_BACKUP_SIZE_BYTES, readBackupFile, validateBackupData } from "./backupData";

beforeEach(() => {
  vi.resetAllMocks();
});

describe("collectBackup", () => {
  it("preserves saved data without image payloads", async () => {
    const saved = { extras: [{ id: "task-1", receiptId: "receipt-1" }] };
    expect(collectBackup(saved)).toEqual(saved);
  });

  describe("readBackupFile", () => {
    it("rejects oversized files before reading them", async () => {
      const file = {
        size: MAX_BACKUP_SIZE_BYTES + 1,
        text: vi.fn(),
      };

      await expect(readBackupFile(file)).rejects.toThrow("8 MB size limit");
      expect(file.text).not.toHaveBeenCalled();
    });

    it("reads files within the size limit", async () => {
      const file = {
        size: MAX_BACKUP_SIZE_BYTES,
        text: vi.fn().mockResolvedValue("{}"),
      };

      await expect(readBackupFile(file)).resolves.toBe("{}");
    });
  });

  it("returns an empty saved state unchanged", async () => {
    expect(collectBackup({ extras: [] })).toEqual({ extras: [] });
  });

  it("requires the decrypted in-memory state instead of reading saved data from local storage", async () => {
    expect(() => collectBackup()).toThrow("in-memory saved-state object");
  });

  it("accepts a versioned ZenSchedule backup and rejects malformed state", () => {
    const backup = { version: 10, extras: [], backlog: [], medications: [] };
    expect(validateBackupData(backup)).toBe(backup);
    expect(() => validateBackupData({ version: 10, extras: [], backlog: {}, medications: [] }))
      .toThrow("valid ZenSchedule backup");
    expect(() => validateBackupData({ extras: [], backlog: [] }))
      .toThrow("valid ZenSchedule backup");
  });
});
