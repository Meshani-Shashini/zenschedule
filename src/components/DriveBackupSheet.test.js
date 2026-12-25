/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { DriveBackupSheet } from "./DriveBackupSheet";

const mount = (plat, props = {}) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(createElement(DriveBackupSheet, {
    open: true,
    connected: false,
    status: "",
    busy: false,
    plat,
    saved: {},
    restoreJson: () => {},
    flash: () => {},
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
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  document.body.innerHTML = "";
});

describe("DriveBackupSheet platform preview", () => {
  it("shows only the iCloud backup UI on iOS", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount("ios", {
      connected: true,
      error: "Google Drive request failed",
      status: "Connected to Google Drive",
      lastResult: { status: "error", message: "Google Drive request failed" },
    });
    const content = screen.container.querySelector(".zs-drive-backup-content");

    expect(screen.container.querySelector(".zs-drive-backup-header h3").textContent)
      .toBe("iCloud Drive backup");
    expect(screen.container.querySelector(".zs-drive-connection-badge")).toBeNull();
    expect(content.textContent).toContain("iCloud Drive (manual backup)");
    expect(content.textContent).toContain("Save to Files > iCloud Drive");
    expect(content.textContent).toContain("not encrypted");
    expect(content.textContent).not.toMatch(/Google|Not connected|Sync failed|Connect|Pulled|Pushed|Rejected|Last successful sync|Receipt\/scan images|Encrypt backup|Advanced|Terms|Privacy Policy/);

    const backupButton = [...content.querySelectorAll("button")]
      .find((button) => button.textContent.trim() === "Back up to iCloud Drive");
    const restoreButton = [...content.querySelectorAll("button")]
      .find((button) => button.textContent.trim() === "Restore from iCloud Drive");
    expect(backupButton.classList.contains("zs-button--primary")).toBe(true);
    expect(backupButton.classList.contains("w-full")).toBe(true);
    expect(restoreButton.classList.contains("zs-button--secondary")).toBe(true);
    expect(restoreButton.classList.contains("w-full")).toBe(true);
    screen.unmount();
  });

  it("keeps the existing Google Drive UI on Android without the iCloud section", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount("android");
    const content = screen.container.querySelector(".zs-drive-backup-content");

    expect(content.textContent).not.toContain("iCloud Drive (manual backup)");
    expect(content.firstElementChild.classList.contains("zs-drive-status-card")).toBe(true);
    expect(content.classList.contains("no-scrollbar")).toBe(true);
    expect(content.classList.contains("overflow-y-auto")).toBe(true);
    expect(screen.container.textContent).toContain("Connect Google Drive");
    expect(screen.container.querySelector(".zs-drive-connection-badge")).not.toBeNull();
    expect(content.textContent).toContain("Pulled");
    expect(content.textContent).toContain("Encrypt backup");
    screen.unmount();
  });

  it("styles the disconnected badge as a non-interactive compact header status", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount("android");
    const badge = screen.container.querySelector(".zs-drive-connection-badge");
    const title = screen.container.querySelector(".zs-drive-backup-header h3");

    expect(badge.tagName).toBe("SPAN");
    expect(badge.textContent).toContain("Not connected");
    expect(badge.style.fontSize).toBe("13px");
    expect(badge.style.padding).toBe("6px 12px");
    expect(badge.style.whiteSpace).toBe("nowrap");
    expect(badge.style.flexShrink).toBe("0");
    expect(badge.closest("button")).toBeNull();
    expect(title.classList.contains("min-w-0")).toBe(true);
    expect(title.classList.contains("truncate")).toBe(true);
    screen.unmount();
  });
});
