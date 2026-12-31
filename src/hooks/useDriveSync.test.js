/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import SparkMD5 from "spark-md5";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authenticate: vi.fn(),
  refreshToken: vi.fn(),
  exportDbSnapshot: vi.fn(),
  getSyncJournalWatermark: vi.fn(),
  markSnapshotSynced: vi.fn(),
  createSnapshotSalt: vi.fn(),
  deriveSnapshotKey: vi.fn(),
  encryptSnapshot: vi.fn(),
  decryptSnapshot: vi.fn(),
  getSnapshotSalt: vi.fn(),
  snapshotKeyCheck: vi.fn(),
  snapshotSaltFromString: vi.fn(),
  snapshotSaltToString: vi.fn(),
  getActiveSnapshotSalt: vi.fn(),
  getSecureRefreshToken: vi.fn(),
  getSecureSnapshotKey: vi.fn(),
  setSecureRefreshToken: vi.fn(),
  setSecureSnapshotKey: vi.fn(),
  clearSecureDriveCredentials: vi.fn(),
  createDriveSnapshotTransport: vi.fn(),
}));

vi.mock("@capacitor-community/generic-oauth2", () => ({
  GenericOAuth2: {
    authenticate: mocks.authenticate,
    refreshToken: mocks.refreshToken,
  },
}));
vi.mock("../lib/db", () => ({
  exportDbSnapshot: mocks.exportDbSnapshot,
  getSyncJournalWatermark: mocks.getSyncJournalWatermark,
  markSnapshotSynced: mocks.markSnapshotSynced,
}));
vi.mock("../lib/driveSnapshot", () => ({
  createSnapshotSalt: mocks.createSnapshotSalt,
  deriveSnapshotKey: mocks.deriveSnapshotKey,
  encryptSnapshot: mocks.encryptSnapshot,
  decryptSnapshot: mocks.decryptSnapshot,
  getSnapshotSalt: mocks.getSnapshotSalt,
  snapshotKeyCheck: mocks.snapshotKeyCheck,
  snapshotSaltFromString: mocks.snapshotSaltFromString,
  snapshotSaltToString: mocks.snapshotSaltToString,
}));
vi.mock("../lib/driveSecureStorage", () => ({
  getSecureRefreshToken: mocks.getSecureRefreshToken,
  getActiveSnapshotSalt: mocks.getActiveSnapshotSalt,
  getSecureSnapshotKey: mocks.getSecureSnapshotKey,
  setSecureRefreshToken: mocks.setSecureRefreshToken,
  setSecureSnapshotKey: mocks.setSecureSnapshotKey,
  clearSecureDriveCredentials: mocks.clearSecureDriveCredentials,
}));
vi.mock("../lib/driveSnapshotTransport", () => ({
  createDriveSnapshotTransport: mocks.createDriveSnapshotTransport,
}));
vi.mock("../lib/syncLock", () => ({
  requestSyncLock: vi.fn((operation) => operation()),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  window.localStorage.clear();
  document.body.innerHTML = "";
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  vi.clearAllMocks();
});

const mount = (element) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(element));
  return {
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
};

const loadHook = async () => {
  vi.stubEnv("VITE_GOOGLE_ANDROID_CLIENT_ID", "android-client-id");
  vi.stubEnv("VITE_GOOGLE_IOS_CLIENT_ID", "ios-client-id");
  vi.resetModules();
  return import("./useDriveSync");
};

const setupDefaults = () => {
  mocks.authenticate.mockResolvedValue({
    access_token: "access",
    expires_in: 3600,
    refresh_token: "refresh-token",
  });
  mocks.getSecureRefreshToken.mockResolvedValue(null);
  mocks.getActiveSnapshotSalt.mockResolvedValue(null);
  mocks.getSecureSnapshotKey.mockResolvedValue(null);
  mocks.setSecureSnapshotKey.mockResolvedValue(undefined);
  mocks.setSecureRefreshToken.mockResolvedValue(undefined);
  mocks.markSnapshotSynced.mockResolvedValue(undefined);
  mocks.createSnapshotSalt.mockReturnValue(new Uint8Array(16).fill(1));
  mocks.snapshotSaltFromString.mockReturnValue(new Uint8Array(16).fill(1));
  mocks.snapshotSaltToString.mockReturnValue("encoded-salt");
  mocks.snapshotKeyCheck.mockResolvedValue("key-proof");
  mocks.deriveSnapshotKey.mockResolvedValue(new Uint8Array(32).fill(2));
  mocks.encryptSnapshot.mockResolvedValue(new Uint8Array([0, 1, 2, 255]));
  mocks.exportDbSnapshot.mockResolvedValue({ database: "zenschedule", tables: [] });
  mocks.createDriveSnapshotTransport.mockReturnValue({
    find: vi.fn().mockResolvedValue(null),
    readBytes: vi.fn(),
    upload: vi.fn().mockResolvedValue({ uploaded: true }),
  });
};

describe("useDriveSync snapshot pipeline", () => {
  it("authenticates, then exits without exporting or contacting Drive when the journal is empty", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    setupDefaults();
    mocks.getSyncJournalWatermark.mockResolvedValue({ count: 0, maxSeq: 0 });
    const { useDriveSync, getLastSyncedAt } = await loadHook();
    let drive;
    const Probe = () => {
      drive = useDriveSync({ platform: "android", canSync: () => true, clock: { getTime: () => Date.now() } });
      return null;
    };
    const view = mount(createElement(Probe));

    await act(async () => {
      expect(await drive.sync()).toMatchObject({ status: "idle" });
    });

    expect(mocks.authenticate).toHaveBeenCalledOnce();
    expect(mocks.authenticate).toHaveBeenCalledWith(expect.objectContaining({
      appId: "android-client-id",
      scope: "https://www.googleapis.com/auth/drive.appdata",
      redirectUrl: "com.yourname.zenschedule:/",
    }));
    expect(mocks.setSecureRefreshToken).toHaveBeenCalledWith("refresh-token");
    expect(mocks.createDriveSnapshotTransport).not.toHaveBeenCalled();
    expect(mocks.exportDbSnapshot).not.toHaveBeenCalled();
    expect(getLastSyncedAt()).toBeNull();
    view.unmount();
  });

  it("requires a recovery secret for first setup and clears the journal only after upload", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    setupDefaults();
    mocks.getSyncJournalWatermark
      .mockResolvedValueOnce({ count: 2, maxSeq: 12 })
      .mockResolvedValueOnce({ count: 2, maxSeq: 12 });
    const transport = {
      find: vi.fn().mockResolvedValue(null),
      readBytes: vi.fn(),
      upload: vi.fn().mockResolvedValue({ uploaded: true }),
    };
    mocks.createDriveSnapshotTransport.mockReturnValue(transport);
    const { useDriveSync } = await loadHook();
    let drive;
    const Probe = () => {
      drive = useDriveSync({ platform: "android", canSync: () => true, clock: { getTime: () => Date.now() } });
      return null;
    };
    const view = mount(createElement(Probe));

    await act(async () => {
      expect(await drive.sync()).toBe(false);
    });
    expect(drive.passphrasePrompt).toBe(true);
    expect(drive.passphraseMode).toBe("create");
    expect(mocks.exportDbSnapshot).not.toHaveBeenCalled();

    await act(async () => {
      drive.submitPassphrase("a sufficiently long secret");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(mocks.deriveSnapshotKey).toHaveBeenCalledWith(
      "a sufficiently long secret",
      new Uint8Array(16).fill(1),
    );
    expect(mocks.setSecureSnapshotKey).toHaveBeenCalledOnce();
    expect(mocks.exportDbSnapshot).toHaveBeenCalledOnce();
    expect(transport.upload).toHaveBeenCalledWith(expect.objectContaining({
      file: null,
      bytes: new Uint8Array([0, 1, 2, 255]),
      md5: SparkMD5.ArrayBuffer.hash(new Uint8Array([0, 1, 2, 255]).buffer),
      salt: "encoded-salt",
      keyCheck: "key-proof",
    }));
    expect(mocks.markSnapshotSynced).toHaveBeenCalledWith(12, expect.any(Number));
    view.unmount();
  });

  it("does not overwrite a remote snapshot protected by a different recovery key", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    setupDefaults();
    mocks.getSyncJournalWatermark.mockResolvedValue({ count: 1, maxSeq: 13 });
    mocks.getSecureSnapshotKey.mockResolvedValue(new Uint8Array(32).fill(2));
    const transport = {
      find: vi.fn().mockResolvedValue({
        id: "remote",
        md5Checksum: "remote-checksum",
        appProperties: { vaultSalt: "encoded-salt", vaultKeyCheck: "different-proof" },
      }),
      readBytes: vi.fn(),
      upload: vi.fn(),
    };
    mocks.createDriveSnapshotTransport.mockReturnValue(transport);
    const { useDriveSync } = await loadHook();
    let drive;
    const Probe = () => {
      drive = useDriveSync({ platform: "android", canSync: () => true, clock: { getTime: () => Date.now() } });
      return null;
    };
    const view = mount(createElement(Probe));

    await act(async () => {
      expect(await drive.sync()).toBe(false);
    });

    expect(drive.passphrasePrompt).toBe(true);
    expect(drive.passphraseMode).toBe("unlock");
    expect(mocks.exportDbSnapshot).not.toHaveBeenCalled();
    expect(transport.upload).not.toHaveBeenCalled();
    expect(mocks.markSnapshotSynced).not.toHaveBeenCalled();
    view.unmount();
  });

  it("clears the journal without re-upload when the encrypted snapshot checksum matches", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    setupDefaults();
    const bytes = new Uint8Array([0, 1, 2, 255]);
    mocks.encryptSnapshot.mockResolvedValue(bytes);
    mocks.getSecureSnapshotKey.mockResolvedValue(new Uint8Array(32).fill(2));
    mocks.getSyncJournalWatermark.mockResolvedValue({ count: 1, maxSeq: 14 });
    const checksum = SparkMD5.ArrayBuffer.hash(bytes.buffer);
    const transport = {
      find: vi.fn().mockResolvedValue({
        id: "remote",
        md5Checksum: checksum,
        appProperties: { vaultSalt: "encoded-salt", vaultKeyCheck: "key-proof" },
      }),
      readBytes: vi.fn(),
      upload: vi.fn(),
    };
    mocks.createDriveSnapshotTransport.mockReturnValue(transport);
    const { useDriveSync } = await loadHook();
    let drive;
    const Probe = () => {
      drive = useDriveSync({ platform: "android", canSync: () => true, clock: { getTime: () => Date.now() } });
      return null;
    };
    const view = mount(createElement(Probe));

    await act(async () => {
      expect(await drive.sync()).toMatchObject({ status: "synced", pushed: 0 });
    });

    expect(transport.upload).not.toHaveBeenCalled();
    expect(mocks.markSnapshotSynced).toHaveBeenCalledWith(14, expect.any(Number));
    view.unmount();
  });
});
