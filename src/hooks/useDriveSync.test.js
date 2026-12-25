/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getLastSyncedAt, useDriveSync } from "./useDriveSync";
import { loadGoogleIdentity } from "../lib/drive";
import { DriveBackupSheet, deriveDriveStatusPresentation } from "../components/DriveBackupSheet";

const { createDriveRecordTransport } = vi.hoisted(() => ({
  createDriveRecordTransport: vi.fn(() => ({
    read: vi.fn().mockRejectedValue(new Error("Stop after token acquisition")),
  })),
}));

vi.mock("../lib/drive", () => ({
  loadGoogleIdentity: vi.fn(() => Promise.resolve()),
}));

vi.mock("../lib/syncLock", () => ({
  requestSyncLock: vi.fn((operation) => operation()),
}));

vi.mock("../lib/driveRecordTransport", () => ({
  createDriveRecordTransport,
  createSafetyGatedTransport: vi.fn(),
  PRESYNC_BACKUP_KEY: "pre-sync-backup",
  PRESYNC_IMAGES_OMITTED_KEY: "pre-sync-images-omitted",
  PRESYNC_PROMPT_DEVICE_KEY: "pre-sync-prompt-device",
  PRESYNC_SAFETY_DEVICE_KEY: "pre-sync-safety-device",
  prepareSafetyCopyData: vi.fn(),
  uploadDriveSafetyCopy: vi.fn(),
  withoutImageData: vi.fn(),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  window.localStorage.clear();
  delete window.google;
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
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

const makeSheet = (props = {}) => createElement(DriveBackupSheet, {
  open: true,
  connected: false,
  status: "Not connected to Google Drive",
  busy: false,
  error: "",
  linked: false,
  autoSync: false,
  onSync: vi.fn(),
  onToggleAuto: vi.fn(),
  onDisconnect: vi.fn(),
  onClose: vi.fn(),
  ...props,
});

const buttonWithText = (container, text) => [...container.querySelectorAll("button")]
  .find((button) => button.textContent.trim() === text);

describe("DriveBackupSheet disconnect flow", () => {
  it("shows disconnect only while connected, independently of the linked flag", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const connected = mount(makeSheet({ connected: true, linked: false }));
    const disconnectButton = buttonWithText(connected.container, "Disconnect Google account");
    expect(disconnectButton).toBeTruthy();
    connected.unmount();

    const busy = mount(makeSheet({ connected: true, busy: true }));
    expect(buttonWithText(busy.container, "Disconnect Google account").disabled).toBe(true);
    busy.unmount();

    const disconnected = mount(makeSheet({ connected: false, linked: true }));
    expect(buttonWithText(disconnected.container, "Disconnect Google account")).toBeUndefined();
    disconnected.unmount();
  });

  it("confirms before disconnecting and supports cancellation", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onDisconnect = vi.fn().mockResolvedValue(true);
    const { container, unmount } = mount(makeSheet({ connected: true, onDisconnect }));

    act(() => buttonWithText(container, "Disconnect Google account").click());
    expect(container.textContent).toContain(
      "Disconnect Google Drive? Your local data stays on this device. Drive backup data is not deleted. Auto-sync will stop.",
    );
    act(() => buttonWithText(container, "Cancel").click());
    expect(onDisconnect).not.toHaveBeenCalled();
    expect(container.textContent).not.toContain("Auto-sync will stop.");

    act(() => buttonWithText(container, "Disconnect Google account").click());
    await act(async () => {
      buttonWithText(container, "Disconnect").click();
      await Promise.resolve();
    });
    expect(onDisconnect).toHaveBeenCalledOnce();
    unmount();
  });
});

describe("DriveBackupSheet status presentation", () => {
  it("shows the expired-session message directly", () => {
    expect(deriveDriveStatusPresentation({
      error: "Google session expired. Tap Connect to sign in again",
    }).message).toBe("Google session expired. Tap Connect to sign in again");
  });

  it("shows syncing and successful sync states", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const syncing = mount(makeSheet({ connected: true, busy: true }));
    expect(syncing.container.textContent).toContain("Syncing…");
    syncing.unmount();

    const synced = mount(makeSheet({
      connected: true,
      lastSyncedAt: Date.now() - 5 * 60 * 1000,
      lastResult: { status: "synced", pulled: 2, pushed: 3, rejected: 1 },
    }));
    expect(synced.container.textContent).toMatch(/Synced • \d+ min ago/);
    expect(synced.container.textContent).toContain("Pulled");
    expect(synced.container.textContent).toContain("Pushed");
    expect(synced.container.textContent).toContain("Rejected");
    synced.unmount();
  });

  it("shows a friendly failure reason and keeps the raw message in collapsed details", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const rawError = "Error — network request timed out";
    const { container, unmount } = mount(makeSheet({ connected: true, error: rawError }));
    expect(container.textContent).toContain("Sync failed");
    expect(container.querySelector(".zs-drive-status-message").textContent)
      .toBe("Check your internet connection and try syncing again.");
    expect(container.querySelector(".zs-drive-error-details").open).toBe(false);
    expect(container.querySelector(".zs-drive-error-details").textContent).toContain(rawError);
    unmount();
  });

  it("uses disconnected presentation for accounts that are not connected", () => {
    expect(deriveDriveStatusPresentation({ connected: false }).label).toBe("Not connected");
  });
});

describe("useDriveSync platform restriction", () => {
  it("does not load Google Identity or start sync on iOS", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    loadGoogleIdentity.mockClear();
    let drive;
    const Probe = () => {
      drive = useDriveSync({
        platform: "ios",
        saved: { current: {} },
        applyData: vi.fn(),
        commitState: vi.fn(),
        canSync: () => true,
        collectBackup: vi.fn(),
        storePreSyncBackup: vi.fn(),
        loadPreSyncBackup: vi.fn(),
        flash: vi.fn(),
        clock: { getTime: () => Date.now() },
      });
      return null;
    };
    const { unmount } = mount(createElement(Probe));

    act(() => drive.setOpen(true));
    await act(async () => {
      expect(await drive.sync()).toBe(false);
    });

    expect(loadGoogleIdentity).not.toHaveBeenCalled();
    expect(drive.error).toBe("");
    unmount();
  });
});

describe("useDriveSync disconnect", () => {
  it("revokes and clears the token and passphrase without changing sync history", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "test-google-client");
    vi.resetModules();
    const { useDriveSync } = await import("./useDriveSync");
    const { getDriveBackupPassphrase, setDriveBackupPassphrase } = await import("../lib/drivePassphrase");
    const token = "test-drive-token";
    const revoke = vi.fn();
    window.google = {
      accounts: {
        oauth2: {
          initTokenClient: ({ callback }) => ({
            requestAccessToken: () => callback({ access_token: token, expires_in: 3600 }),
          }),
          revoke,
        },
      },
    };
    localStorage.setItem("zs_drive", JSON.stringify({
      linked: true,
      auto: true,
      last: 12345,
      lastSuccessful: 12345,
    }));
    setDriveBackupPassphrase("keep-this-secret-until-disconnect");

    let drive;
    const canSync = () => true;
    const Probe = () => {
      drive = useDriveSync({
        saved: { current: {} },
        applyData: vi.fn(),
        commitState: vi.fn(),
        canSync,
        collectBackup: vi.fn(),
        storePreSyncBackup: vi.fn(),
        loadPreSyncBackup: vi.fn(),
        flash: vi.fn(),
        clock: { getTime: () => Date.now() },
      });
      return null;
    };
    const { unmount } = mount(createElement(Probe));

    await act(async () => {
      await drive.sync();
    });
    expect(drive.connected).toBe(true);

    await act(async () => {
      await drive.disconnect();
    });

    expect(revoke).toHaveBeenCalledWith(token);
    expect(drive.connected).toBe(false);
    expect(drive.linked).toBe(false);
    expect(drive.autoSync).toBe(false);
    expect(getDriveBackupPassphrase()).toBeNull();
    expect(JSON.parse(localStorage.getItem("zs_drive"))).toMatchObject({
      last: 12345,
      lastSuccessful: 12345,
      linked: false,
      auto: false,
    });
    unmount();
  });

  it("clears the cached token after a mocked 401 and does not retry the request", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "test-google-client");
    vi.resetModules();
    const { useDriveSync } = await import("./useDriveSync");
    const { createDriveRecordTransport } = await import("../lib/driveRecordTransport");
    const requestAccessToken = vi.fn();
    const initTokenClient = vi.fn(({ callback }) => ({
      requestAccessToken: () => {
        requestAccessToken();
        callback({ access_token: "test-drive-token", expires_in: 3600 });
      },
    }));
    const request = vi.fn(async () => {
      const error = Object.assign(
        new Error("Google session expired. Tap Connect to sign in again"),
        { status: 401 },
      );
      onAuthError(error);
      throw error;
    });
    let onAuthError;
    createDriveRecordTransport.mockImplementationOnce((options) => {
      onAuthError = options.onAuthError;
      return { read: request };
    });
    window.google = { accounts: { oauth2: { initTokenClient } } };

    let drive;
    const Probe = () => {
      drive = useDriveSync({
        saved: { current: {} },
        applyData: vi.fn(),
        commitState: vi.fn(),
        canSync: () => true,
        collectBackup: vi.fn(),
        storePreSyncBackup: vi.fn(),
        loadPreSyncBackup: vi.fn(),
        flash: vi.fn(),
        clock: { getTime: () => Date.now() },
      });
      return null;
    };
    const { unmount } = mount(createElement(Probe));

    await act(async () => {
      await drive.sync();
    });

    expect(request).toHaveBeenCalledOnce();
    expect(requestAccessToken).toHaveBeenCalledOnce();
    expect(drive.connected).toBe(false);
    expect(drive.error).toBe("Google session expired. Tap Connect to sign in again");

    await act(async () => {
      await drive.sync();
    });

    expect(requestAccessToken).toHaveBeenCalledTimes(2);
    unmount();
  });
});
