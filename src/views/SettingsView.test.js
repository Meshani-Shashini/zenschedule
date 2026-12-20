/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NotificationSettingsCard } from "./SettingsView";
import { SettingsValuePill } from "../components/SettingsDesignSystem";

const mount = (props) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(createElement(NotificationSettingsCard, props)));
  return {
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };

  const mountComponent = (Component, props) => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(createElement(Component, props)));
    return {
      container,
      unmount: () => {
        act(() => root.unmount());
        container.remove();
      },
    };
  };
};

afterEach(() => {
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  document.body.innerHTML = "";
});

describe("NotificationSettingsCard", () => {
  it("does not show Enabled when browser notifications are switched off", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount({
      notifOn: false,
      permission: "granted",
      native: false,
      nativePermission: "unsupported",
      triggerSupported: false,
      triggerStatus: "Browser notifications are off.",
      hideDetailsOnLockScreen: true,
      hideTaskNotesOnLockScreen: true,
      autoRead: false,
      onBrowserToggle: vi.fn(),
      onOpenNativeSettings: vi.fn(),
      onHideDetailsChange: vi.fn(),
      onHideTaskNotesChange: vi.fn(),
      onAutoReadChange: vi.fn(),
      onTestNotification: vi.fn(),
      onOpenCommands: vi.fn(),
    });

    describe("Settings design system", () => {
      it("uses shared value-pill classes for Settings controls", () => {
        globalThis.IS_REACT_ACT_ENVIRONMENT = true;
        const screen = mountComponent(SettingsValuePill, {
          label: "Currency",
          value: "LKR",
          options: [{ value: "LKR", label: "LKR" }],
          onChange: vi.fn(),
        });

        const trigger = screen.container.querySelector('[aria-haspopup="dialog"]');
        expect(trigger?.classList.contains("zs-settings-value-pill")).toBe(true);
        screen.unmount();
      });

      it("contains no native select or checkbox controls", () => {
        const source = readFileSync(new URL("./SettingsView.jsx", import.meta.url), "utf8");
        expect(source).not.toMatch(/<select\b/);
        expect(source).not.toMatch(/type=["']checkbox["']/);
      });

      it("has no one-off Settings typography or radius classes", () => {
        const source = readFileSync(new URL("./SettingsView.jsx", import.meta.url), "utf8");
        expect(source).not.toMatch(/\b(?:text-(?:xs|sm|md|lg|xl)|rounded-(?:xl|2xl))\b/);
      });
    });

    expect(screen.container.textContent).toContain("Not enabled");
    expect(screen.container.textContent).not.toContain("Enabled");
    screen.unmount();
  });

  it("shows blocked browser-settings help after a denied toggle", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onBrowserToggle = vi.fn().mockResolvedValue({
      enabled: false,
      permission: "denied",
    });
    const screen = mount({
      notifOn: false,
      permission: "denied",
      native: false,
      nativePermission: "unsupported",
      triggerSupported: false,
      triggerStatus: "Browser notifications are off.",
      hideDetailsOnLockScreen: true,
      hideTaskNotesOnLockScreen: true,
      autoRead: false,
      onBrowserToggle,
      onOpenNativeSettings: vi.fn(),
      onHideDetailsChange: vi.fn(),
      onHideTaskNotesChange: vi.fn(),
      onAutoReadChange: vi.fn(),
      onTestNotification: vi.fn(),
      onOpenCommands: vi.fn(),
    });

    await act(async () => {
      screen.container.querySelector('[role="switch"]').click();
      await Promise.resolve();
    });

    expect(onBrowserToggle).toHaveBeenCalledWith(true);
    expect(screen.container.textContent).toContain(
      "Notifications are blocked. Enable them in your browser's site settings, then come back",
    );
    screen.unmount();
  });
});
