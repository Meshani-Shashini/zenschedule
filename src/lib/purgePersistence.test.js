import { describe, expect, it, vi } from "vitest";
import { persistPurgeResult } from "./purgePersistence";

describe("persistPurgeResult", () => {
  it("deletes images only after the purged state has persisted", async () => {
    const calls = [];
    const result = {
      state: { extras: [] },
      imageIdsToDelete: ["image-1"],
    };

    await expect(persistPurgeResult(result, {
      persist: vi.fn(async (state) => {
        calls.push(["persist", state]);
      }),
      deleteImage: vi.fn(async (id) => {
        calls.push(["delete", id]);
        return true;
      }),
    })).resolves.toEqual([{ id: "image-1", deleted: true }]);

    expect(calls).toEqual([["persist", result.state], ["delete", "image-1"]]);
  });

  it("does not delete images when persistence fails", async () => {
    const deleteImage = vi.fn();

    await expect(persistPurgeResult({
      state: { extras: [] },
      imageIdsToDelete: ["image-1"],
    }, {
      persist: vi.fn().mockRejectedValue(new Error("storage failed")),
      deleteImage,
    })).rejects.toThrow("storage failed");

    expect(deleteImage).not.toHaveBeenCalled();
  });
});
