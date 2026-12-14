import { beforeEach, describe, expect, it, vi } from "vitest";

const { getImage, listImageIds } = vi.hoisted(() => ({
  getImage: vi.fn(),
  listImageIds: vi.fn(),
}));

vi.mock("./imageStore", () => ({ getImage, listImageIds }));

import { collectBackup } from "./backupData";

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
