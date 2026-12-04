import { beforeEach, describe, expect, it, vi } from "vitest";

const { deleteImage, getImage, putImage } = vi.hoisted(() => ({
  deleteImage: vi.fn(),
  getImage: vi.fn(),
  putImage: vi.fn(),
}));

vi.mock("./imageStore", () => ({ deleteImage, getImage, putImage }));

import { migrateImages } from "./imageMigration";

beforeEach(() => {
  vi.resetAllMocks();
});

describe("migrateImages", () => {
  it("moves verified inline receipt and scan images into the image store", async () => {
    putImage.mockResolvedValue(true);
    getImage.mockImplementation(async (id) => ({
      FI001: "receipt-data",
      BK001: "scan-data",
    })[id]);
    const saved = {
      extras: [{ id: "FI001", rcpt: "receipt-data" }],
      backlog: [{ id: "BK001", img: "scan-data" }],
      imagesMigrated: false,
    };

    await expect(migrateImages(saved)).resolves.toEqual({
      extras: [{ id: "FI001", receiptId: "FI001" }],
      backlog: [{ id: "BK001", receiptId: "BK001" }],
      imagesMigrated: true,
    });
    expect(putImage).toHaveBeenCalledTimes(2);
  });

  it("leaves an inline image untouched when storing it fails", async () => {
    putImage.mockResolvedValue(false);
    const saved = {
      extras: [{ id: "FI001", rcpt: "receipt-data" }],
      backlog: [],
      imagesMigrated: false,
    };

    await expect(migrateImages(saved)).resolves.toEqual(saved);
  });
});
