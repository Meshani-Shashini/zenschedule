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
  it("uses Google Drive Backup on iOS", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount("ios", {
      connected: true,
      error: "Google Drive request failed",
      status: "Connected to Google Drive",
      lastResult: { status: "error", message: "Google Drive request failed" },
    });
    const content = screen.container.querySelector(".zs-drive-backup-content");

    expect(screen.container.querySelector(".zs-drive-backup-header h3").textContent)
      .toBe("Google Drive backup");
    expect(content.textContent).not.toContain("iCloud");
    expect(content.textContent).toContain("Google");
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
    expect(content.textContent).toContain("Always encrypted");
    expect(content.textContent).toContain("recovery secret");
    expect(content.textContent).not.toContain("Pulled");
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
