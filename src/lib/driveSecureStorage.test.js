import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  platform: "ios",
  values: new Map(),
  keys: vi.fn(async () => ({ value: [...state.values.keys()] })),
  get: vi.fn(async ({ key }) => ({ value: state.values.get(key) })),
  set: vi.fn(async ({ key, value }) => {
    state.values.set(key, value);
    return { value: true };
  }),
  remove: vi.fn(async ({ key }) => ({ value: state.values.delete(key) })),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: { getPlatform: () => state.platform },
}));
vi.mock("capacitor-secure-storage-plugin", () => ({
  SecureStoragePlugin: {
    keys: state.keys,
    get: state.get,
    set: state.set,
    remove: state.remove,
  },
}));

import {
  clearSecureDriveCredentials,
  getSecureRefreshToken,
  setSecureRefreshToken,
} from "./driveSecureStorage";

beforeEach(() => {
  state.platform = "ios";
  state.values.clear();
  vi.clearAllMocks();
});

describe("native Drive credential storage", () => {
  it("namespaces refresh tokens in the native secure store", async () => {
    await setSecureRefreshToken("refresh-token");

    await expect(getSecureRefreshToken()).resolves.toBe("refresh-token");
    expect([...state.values.keys()]).toContain("zenschedule-drive-vault:google-refresh-token");

    await clearSecureDriveCredentials();
    await expect(getSecureRefreshToken()).resolves.toBeNull();
  });

  it("refuses to use the plugin's unencrypted browser storage", async () => {
    state.platform = "web";
    await expect(getSecureRefreshToken()).rejects.toThrow(/mobile app/);
    expect(state.keys).not.toHaveBeenCalled();
  });
});
