import { afterEach, describe, expect, it, vi } from "vitest";
import { createDeviceScopedId, getDeviceId } from "./deviceIds";

const makeStorage = () => {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, String(value)),
  };
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("device-scoped IDs", () => {
  it("persists one four-character base36 device ID", () => {
    const storage = makeStorage();
    const random = vi.spyOn(Math, "random").mockReturnValue(0.5);

    const first = getDeviceId(storage);
    const second = getDeviceId(storage);

    expect(first).toMatch(/^[a-z0-9]{4}$/);
    expect(second).toBe(first);
    expect(storage.getItem("zs_device_id")).toBe(first);
    expect(random).toHaveBeenCalledTimes(1);
  });

  it("generates 10,000 unique IDs", () => {
    const storage = makeStorage();
    const ids = new Set(Array.from({ length: 10_000 }, () => createDeviceScopedId("L", storage)));

    expect(ids.size).toBe(10_000);
  });

  it("distinguishes IDs from two devices with the same starting data", () => {
    const storageA = makeStorage();
    const storageB = makeStorage();
    vi.spyOn(Math, "random").mockReturnValue(0);

    const first = createDeviceScopedId("N", storageA);
    const second = createDeviceScopedId("N", storageB);

    expect(first).not.toBe(second);
    expect(first).toMatch(/^N[a-z0-9]+[a-z0-9]{4}[a-z0-9]{2}$/);
    expect(second).toMatch(/^N[a-z0-9]+[a-z0-9]{4}[a-z0-9]{2}$/);
  });
});
