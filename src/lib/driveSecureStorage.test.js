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
  getSecureSnapshotKey,
  setSecureRefreshToken,
  setSecureSnapshotKey,
} from "./driveSecureStorage";

beforeEach(() => {
  state.platform = "ios";
  state.values.clear();
  vi.clearAllMocks();
});

describe("native Drive credential storage", () => {
  it("namespaces refresh tokens and AES keys in the native secure store", async () => {
    const salt = new Uint8Array(16).fill(1);
    const key = new Uint8Array(32).fill(2);
    await setSecureRefreshToken("refresh-token");
    await setSecureSnapshotKey(salt, key);

    await expect(getSecureRefreshToken()).resolves.toBe("refresh-token");
    await expect(getSecureSnapshotKey(salt)).resolves.toEqual(key);
    expect([...state.values.keys()]).toContain("zenschedule-drive-vault:google-refresh-token");
    expect([...state.values.keys()].some((value) => value.startsWith("zenschedule-drive-vault:snapshot-key-"))).toBe(true);

    await clearSecureDriveCredentials();
    await expect(getSecureRefreshToken()).resolves.toBeNull();
    await expect(getSecureSnapshotKey(salt)).resolves.toEqual(key);
  });

  it("refuses to use the plugin's unencrypted browser storage", async () => {
    state.platform = "web";
    await expect(getSecureRefreshToken()).rejects.toThrow(/mobile app/);
    expect(state.keys).not.toHaveBeenCalled();
  });
});
