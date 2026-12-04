import { afterEach, describe, expect, it, vi } from "vitest";
import { clearImages, deleteImage, getImage, hasIndexedDb, listImageIds, putImage } from "./imageStore";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("image store without IndexedDB", () => {
  it("reports unavailable and resolves operations to their failure fallbacks", async () => {
    vi.stubGlobal("indexedDB", undefined);
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(hasIndexedDb()).toBe(false);
    await expect(putImage("image-1", "data:image/png;base64,AA==")).resolves.toBe(false);
    await expect(getImage("image-1")).resolves.toBeNull();
    await expect(deleteImage("image-1")).resolves.toBe(false);
    await expect(listImageIds()).resolves.toEqual([]);
    await expect(clearImages()).resolves.toBe(false);
    expect(warning).toHaveBeenCalledTimes(1);
  });
});
