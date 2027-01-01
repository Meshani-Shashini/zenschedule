/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ICloudBackup, shareBackupFile } from "./ICloudBackup";

const mount = (props = {}) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(createElement(ICloudBackup, {
    saved: { version: 10, extras: [], backlog: [] },
    restoreJson: vi.fn().mockResolvedValue(false),
    onClose: vi.fn(),
    ...props,
  })));
  return {
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
};

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

describe("iCloud backup sheet", () => {
  it("shares the JSON backup file and marks the backup saved", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { share, canShare: () => true });
    const onBackupSaved = vi.fn();
    const screen = mount({ onBackupSaved });
    const backupButton = [...screen.container.querySelectorAll("button")]
      .find((button) => button.textContent.includes("Back up to iCloud"));

    await act(async () => {
      backupButton.click();
      await Promise.resolve();
    });

    expect(share).toHaveBeenCalledOnce();
    expect(share.mock.calls[0][0].files[0].name).toMatch(/^zenschedule-backup-.*\.json$/);
    expect(share.mock.calls[0][0].files[0].type).toBe("application/json");
    expect(onBackupSaved).toHaveBeenCalledOnce();
    screen.unmount();
  });

  it("downloads when file sharing is unsupported", async () => {
    const download = vi.fn();
    const file = new File(["{}"], "backup.json", { type: "application/json" });

    await expect(shareBackupFile(file, { navigatorLike: {}, download })).resolves.toBe("downloaded");
    expect(download).toHaveBeenCalledWith(file);
  });

  it("does not download when the user cancels the share sheet", async () => {
    const download = vi.fn();
    const file = new File(["{}"], "backup.json", { type: "application/json" });
    const navigatorLike = {
      canShare: () => true,
      share: vi.fn().mockRejectedValue(Object.assign(new Error("cancelled"), { name: "AbortError" })),
    };

    await expect(shareBackupFile(file, { navigatorLike, download })).resolves.toBe("cancelled");
    expect(download).not.toHaveBeenCalled();
  });
});
