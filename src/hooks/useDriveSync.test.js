import { afterEach, describe, expect, it, vi } from "vitest";
import { getLastSyncedAt } from "./useDriveSync";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getLastSyncedAt", () => {
  it("reads the last successful sync from Drive preferences", () => {
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(() => JSON.stringify({ last: 12345, linked: true })),
    });

    expect(getLastSyncedAt()).toBe(12345);
  });

  it("returns null when the device has never synced or preferences are invalid", () => {
    vi.stubGlobal("localStorage", { getItem: vi.fn(() => null) });
    expect(getLastSyncedAt()).toBeNull();

    vi.stubGlobal("localStorage", { getItem: vi.fn(() => "invalid") });
    expect(getLastSyncedAt()).toBeNull();
  });
});
