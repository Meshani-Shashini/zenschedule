/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MeView } from "./MeView";

const mount = (plat, actions = {}) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(createElement(MeView, {
    data: {
      profile: {},
      completionPolicy: "PROMPT",
      workHours: { start: "09:00", end: "18:00" },
      plat,
      driveAutoSync: true,
      driveStatus: plat === "ios" ? "Local only" : "Offline",
    },
    actions: {
      ...Object.fromEntries([
        "onHistory", "onSettings", "onShopping", "onWallet", "onMeds", "onCalendar",
        "onReports", "onCharts", "onDriveToggle", "onDriveOpen", "onPolicyChange",
        "onWorkHoursChange",
      ].map((key) => [key, () => {}])),
      ...actions,
    },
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

describe("Me backup section platform routing", () => {
  it("shows manual iCloud backup status on iOS without Google or auto-sync controls", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount("ios");

    expect(screen.container.textContent).toContain("iCloud Backup");
    expect(screen.container.textContent).toContain("Local only");
    expect(screen.container.textContent).toContain("iCloud backup settings");
    expect(screen.container.textContent).not.toContain("Google Drive");
    expect(screen.container.textContent).not.toContain("Automatic backup");
    screen.unmount();
  });

  it("keeps Google Drive and automatic backup controls on Android", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount("android");

    expect(screen.container.textContent).toContain("Google Drive Backup");
    expect(screen.container.textContent).toContain("Automatic backup");
    expect(screen.container.textContent).toContain("Backup settings");
    screen.unmount();
  });

  it("keeps Shopping List and Wallet shortcuts available from Me", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onShopping = vi.fn();
    const onWallet = vi.fn();
    const screen = mount("ios", { onShopping, onWallet });
    const shortcut = (label) => Array.from(screen.container.querySelectorAll("button"))
      .find((button) => button.textContent.includes(label));

    act(() => shortcut("Shopping List").click());
    act(() => shortcut("Wallet").click());

    expect(onShopping).toHaveBeenCalledOnce();
    expect(onWallet).toHaveBeenCalledOnce();
    screen.unmount();
  });
});
