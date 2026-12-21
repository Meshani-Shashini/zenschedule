import { beforeEach, describe, expect, it, vi } from "vitest";

const { getImage, listImageIds } = vi.hoisted(() => ({
  getImage: vi.fn(),
  listImageIds: vi.fn(),
}));

vi.mock("./imageStore", () => ({ getImage, listImageIds }));

import { collectBackup, MAX_BACKUP_SIZE_BYTES, readBackupFile } from "./backupData";

beforeEach(() => {
  vi.resetAllMocks();
});

describe("collectBackup", () => {
  it("adds available IndexedDB images while preserving saved data", async () => {
    listImageIds.mockResolvedValue(["receipt-1", "receipt-2"]);
    getImage.mockImplementation(async (id) => (id === "receipt-1" ? "data:image/png;base64,AA==" : null));
    const saved = { extras: [{ id: "task-1", receiptId: "receipt-1" }] };

    await expect(collectBackup(saved)).resolves.toEqual({
      ...saved,
      images: { "receipt-1": "data:image/png;base64,AA==" },
    });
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

  it("adds an empty image map when the store has no image IDs", async () => {
    listImageIds.mockResolvedValue([]);

    await expect(collectBackup({ extras: [] })).resolves.toEqual({ extras: [], images: {} });
    expect(getImage).not.toHaveBeenCalled();
  });

  it("requires the decrypted in-memory state instead of reading saved data from local storage", async () => {
    await expect(collectBackup()).rejects.toThrow("in-memory saved-state object");
    expect(listImageIds).not.toHaveBeenCalled();
  });
});
