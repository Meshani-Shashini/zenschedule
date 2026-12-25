/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ICloudBackup, shareBackupFile } from "./ICloudBackup";
import { collectBackup, MAX_BACKUP_SIZE_BYTES } from "../lib/backupData";

vi.mock("../lib/backupData", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, collectBackup: vi.fn() };
});

const mount = (props) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(createElement(ICloudBackup, props)));
  return {
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
};

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  document.body.innerHTML = "";
});

describe("ICloudBackup", () => {
  it("renders from the iOS preview state and stays hidden for Android", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const props = { saved: {}, restoreJson: vi.fn(), flash: vi.fn() };
    const iosScreen = mount({ ...props, plat: "ios" });
    expect(iosScreen.container.textContent).toContain("iCloud Drive (manual backup)");
    iosScreen.unmount();

    const androidScreen = mount({ ...props, plat: "android" });
    expect(androidScreen.container.textContent).toBe("");
    androidScreen.unmount();
  });

  it("does not keep or offer an oversized prepared backup", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const saved = { tasks: [] };
    const flash = vi.fn();
    collectBackup.mockResolvedValue({ payload: "x".repeat(MAX_BACKUP_SIZE_BYTES) });
    const screen = mount({ plat: "ios", saved, restoreJson: vi.fn(), flash });

    await act(async () => {
      screen.container.querySelector("button").click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(collectBackup).toHaveBeenCalledWith(saved);
    expect(flash).toHaveBeenCalledWith("This backup exceeds the 8 MB limit and was not saved.");
    expect(screen.container.textContent).not.toContain("Save to iCloud Drive");
    screen.unmount();
  });

  it("waits for preparation, then calls the native share method directly on tap two", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const share = vi.fn(() => new Promise(() => {}));
    vi.stubGlobal("navigator", { share });
    const flash = vi.fn();
    collectBackup.mockResolvedValue({ tasks: [] });
    const screen = mount({ plat: "ios", saved: {}, restoreJson: vi.fn(), flash });

    await act(async () => {
      screen.container.querySelector("button").click();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(share).not.toHaveBeenCalled();

    act(() => {
      screen.container.querySelector("button").click();
      expect(share).toHaveBeenCalledWith({ files: [expect.any(File)] });
    });
    screen.unmount();
  });

  it("downloads when file sharing is unsupported or share fails", async () => {
    const file = new File(["{}"], "backup.json", { type: "application/json" });
    const download = vi.fn();
    const unavailable = await shareBackupFile(file, { navigatorLike: {}, download });
    expect(unavailable).toBe("downloaded");

    const share = vi.fn().mockRejectedValue(new Error("share failed"));
    const failed = await shareBackupFile(file, {
      navigatorLike: { share },
      download,
    });
    expect(share).toHaveBeenCalledWith({ files: [file] });
    expect(failed).toBe("downloaded");
    expect(download).toHaveBeenCalledTimes(2);
    expect(download).toHaveBeenNthCalledWith(1, file);
    expect(download).toHaveBeenNthCalledWith(2, file);
  });

  it("does not download when the user cancels the share sheet", async () => {
    const file = new File(["{}"], "backup.json", { type: "application/json" });
    const download = vi.fn();
    const share = vi.fn().mockRejectedValue(new DOMException("Cancelled", "AbortError"));

    await expect(shareBackupFile(file, {
      navigatorLike: { share },
      download,
    })).resolves.toBe("cancelled");
    expect(download).not.toHaveBeenCalled();
  });
});
