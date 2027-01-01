/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import SparkMD5 from "spark-md5";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  loadGoogleIdentity: vi.fn(),
  initTokenClient: vi.fn(),
  requestAccessToken: vi.fn(),
  tokenCallback: null,
  errorCallback: null,
  exportDbSnapshot: vi.fn(),
  getSyncJournalWatermark: vi.fn(),
  markSnapshotSynced: vi.fn(),
  serializeSnapshot: vi.fn(),
  createDriveSnapshotTransport: vi.fn(),
}));

vi.mock("../lib/drive", () => ({
  loadGoogleIdentity: mocks.loadGoogleIdentity,
}));
vi.mock("../lib/db", () => ({
  exportDbSnapshot: mocks.exportDbSnapshot,
  getSyncJournalWatermark: mocks.getSyncJournalWatermark,
  markSnapshotSynced: mocks.markSnapshotSynced,
}));
vi.mock("../lib/driveSnapshot", () => ({
  serializeSnapshot: mocks.serializeSnapshot,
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
  mocks.tokenCallback = null;
  mocks.errorCallback = null;
});

const mount = (element) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(element));
  return {
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
};

const loadHook = async (clientId = "web-client-id.apps.googleusercontent.com") => {
  vi.stubEnv("VITE_GOOGLE_CLIENT_ID", clientId);
  vi.resetModules();
  return import("./useDriveSync");
};

const setupDefaults = () => {
  const google = { accounts: { oauth2: { initTokenClient: mocks.initTokenClient } } };
  mocks.loadGoogleIdentity.mockResolvedValue(google);
  mocks.initTokenClient.mockImplementation((options) => {
    mocks.tokenCallback = options.callback;
    mocks.errorCallback = options.error_callback;
    return { requestAccessToken: mocks.requestAccessToken };
  });
  mocks.getSyncJournalWatermark.mockResolvedValue({ count: 0, maxSeq: 0 });
  mocks.markSnapshotSynced.mockResolvedValue(undefined);
  mocks.serializeSnapshot.mockReturnValue(new Uint8Array([0, 1, 2, 255]));
  mocks.exportDbSnapshot.mockResolvedValue({ database: "zenschedule", tables: [] });
  mocks.createDriveSnapshotTransport.mockReturnValue({
    find: vi.fn().mockResolvedValue(null),
    upload: vi.fn().mockResolvedValue({ uploaded: true }),
  });
};

const openDriveSheet = async (drive) => {
  await act(async () => {
    drive.setOpen(true);
    await Promise.resolve();
  });
};

describe("useDriveSync Google sign-in and snapshot pipeline", () => {
  it("preloads GIS and requests a web token synchronously before syncing", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    setupDefaults();
    const { useDriveSync, getLastSyncedAt } = await loadHook();
    let drive;
    const Probe = () => {
      drive = useDriveSync({ platform: "web", canSync: () => true, clock: { getTime: () => Date.now() } });
      return null;
    };
    const view = mount(createElement(Probe));

    await openDriveSheet(drive);
    expect(drive.identityReady).toBe(true);
    expect(mocks.initTokenClient).toHaveBeenCalledWith(expect.objectContaining({
      client_id: "web-client-id.apps.googleusercontent.com",
      scope: "https://www.googleapis.com/auth/drive.appdata",
      callback: expect.any(Function),
      error_callback: expect.any(Function),
    }));

    await act(async () => {
      drive.connectOrSync();
      expect(mocks.requestAccessToken).toHaveBeenCalledOnce();
      expect(mocks.requestAccessToken).toHaveBeenCalledWith({ prompt: "consent" });
      mocks.tokenCallback({ access_token: "access", expires_in: 3600 });
      await drive.waitForIdle();
    });

    expect(drive.connected).toBe(true);
    expect(mocks.createDriveSnapshotTransport).not.toHaveBeenCalled();
    expect(getLastSyncedAt()).toBeNull();
    view.unmount();
  });

  it("keeps the account connected and shows the Drive API error after an upload fails", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    setupDefaults();
    mocks.getSyncJournalWatermark.mockResolvedValue({ count: 1, maxSeq: 9 });
    const apiError = Object.assign(new Error("Drive API has not been used in this project."), {
      code: "SERVICE_DISABLED",
    });
    const transport = {
      find: vi.fn().mockResolvedValue(null),
      upload: vi.fn().mockRejectedValue(apiError),
    };
    mocks.createDriveSnapshotTransport.mockReturnValue(transport);
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const { useDriveSync } = await loadHook();
    let drive;
    const Probe = () => {
      drive = useDriveSync({ platform: "android", canSync: () => true, clock: { getTime: () => Date.now() } });
      return null;
    };
    const view = mount(createElement(Probe));

    await openDriveSheet(drive);
    await act(async () => {
      drive.connectOrSync();
      mocks.tokenCallback({ access_token: "access", expires_in: 3600 });
      await drive.waitForIdle();
    });

    expect(drive.connected).toBe(true);
    expect(drive.error).toBe("SERVICE_DISABLED: Drive API has not been used in this project.");
    expect(errorLog).toHaveBeenCalledWith("Google Drive sync failed", apiError);
    errorLog.mockRestore();
    view.unmount();
  });

  it("does not initialize or run Google Drive sign-in on iOS", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    setupDefaults();
    const { useDriveSync } = await loadHook();
    let drive;
    const Probe = () => {
      drive = useDriveSync({ platform: "ios", canSync: () => true });
      return null;
    };
    const view = mount(createElement(Probe));

    await openDriveSheet(drive);
    drive.connectOrSync();

    expect(drive.identityReady).toBe(false);
    expect(mocks.loadGoogleIdentity).not.toHaveBeenCalled();
    expect(mocks.requestAccessToken).not.toHaveBeenCalled();
    view.unmount();
  });

  it("shows a specific configuration error when the Client ID is missing or a placeholder", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    setupDefaults();
    const { useDriveSync } = await loadHook(" your-client-id ");
    let drive;
    const Probe = () => {
      drive = useDriveSync({ canSync: () => true });
      return null;
    };
    const view = mount(createElement(Probe));

    await openDriveSheet(drive);

    expect(drive.error).toBe("Missing VITE_GOOGLE_CLIENT_ID in .env.local");
    expect(mocks.loadGoogleIdentity).not.toHaveBeenCalled();
    view.unmount();
  });

  it("surfaces and logs popup errors with their exact code and message", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    setupDefaults();
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const { useDriveSync } = await loadHook();
    let drive;
    const Probe = () => {
      drive = useDriveSync({ canSync: () => true });
      return null;
    };
    const view = mount(createElement(Probe));

    await openDriveSheet(drive);
    const popupError = { type: "popup_failed_to_open", message: "Popup blocked by browser." };
    await act(async () => {
      mocks.errorCallback(popupError);
    });

    expect(drive.error).toBe("popup_failed_to_open: Popup blocked by browser.");
    expect(errorLog).toHaveBeenCalledWith("Google Identity Services sign-in failed", popupError);
    errorLog.mockRestore();
    view.unmount();
  });

  it("uploads a snapshot and marks its journal watermark after successful sync", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    setupDefaults();
    mocks.getSyncJournalWatermark.mockResolvedValue({ count: 2, maxSeq: 12 });
    const bytes = new Uint8Array([0, 1, 2, 255]);
    mocks.serializeSnapshot.mockReturnValue(bytes);
    const transport = {
      find: vi.fn().mockResolvedValue(null),
      upload: vi.fn().mockResolvedValue({ uploaded: true }),
    };
    mocks.createDriveSnapshotTransport.mockReturnValue(transport);
    const { useDriveSync } = await loadHook();
    let drive;
    const Probe = () => {
      drive = useDriveSync({ canSync: () => true, clock: { getTime: () => Date.now() } });
      return null;
    };
    const view = mount(createElement(Probe));

    await openDriveSheet(drive);
    await act(async () => {
      drive.connectOrSync();
      mocks.tokenCallback({ access_token: "access", expires_in: 3600 });
      await drive.waitForIdle();
    });

    expect(mocks.serializeSnapshot).toHaveBeenCalledWith({ database: "zenschedule", tables: [] });
    expect(transport.upload).toHaveBeenCalledWith({
      file: null,
      bytes,
      md5: SparkMD5.ArrayBuffer.hash(bytes.buffer),
    });
    expect(mocks.markSnapshotSynced).toHaveBeenCalledWith(12, expect.any(Number));
    view.unmount();
  });
});
