/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NotificationSettingsCard, ProfilePhotoRemoval } from "./SettingsView";
import { SettingsValuePill } from "../components/SettingsDesignSystem";

const mount = (Component, props) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const render = (nextProps) => act(() => root.render(createElement(Component, nextProps)));
  render(props);
  return {
    container,
    rerender: render,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
};

const notificationProps = (overrides = {}) => ({
  notifOn: false,
  permission: "default",
  native: false,
  nativePermission: "unsupported",
  triggerSupported: false,
  triggerStatus: "",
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
  ...overrides,
});

afterEach(() => {
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  document.body.innerHTML = "";
});

describe("NotificationSettingsCard", () => {
  it("does not show Enabled when browser notifications are switched off", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount(NotificationSettingsCard, notificationProps({
      permission: "granted",
      triggerStatus: "Browser notifications are off.",
    }));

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
    const screen = mount(NotificationSettingsCard, notificationProps({
      permission: "denied",
      onBrowserToggle,
    }));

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

  it("pads the two reminder accordions and their content", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount(NotificationSettingsCard, notificationProps());
    const paddedSections = screen.container.querySelectorAll(".zs-settings-section--notification-padded");

    expect(paddedSections).toHaveLength(2);
    for (const section of paddedSections) {
      expect(section.querySelector(".zs-accordion__header")).not.toBeNull();
      expect(section.querySelector(".zs-settings-section__content")).not.toBeNull();
    }
    screen.unmount();
  });
});

describe("ProfilePhotoRemoval", () => {
  it("requires inline confirmation and clears the photo from the profile", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const profile = { name: "Ada", photo: "data:image/png;base64,abc" };
    const setProfile = vi.fn();
    const screen = mount(ProfilePhotoRemoval, { profile, setProfile });
    const buttonByText = (text) => Array.from(screen.container.querySelectorAll("button"))
      .find((button) => button.textContent.trim() === text);

    act(() => buttonByText("Remove photo").click());
    expect(screen.container.textContent).toContain("Remove this profile photo?");
    act(() => buttonByText("Keep photo").click());
    expect(screen.container.textContent).not.toContain("Remove this profile photo?");

    act(() => buttonByText("Remove photo").click());
    act(() => buttonByText("Remove photo").click());
    const updateProfile = setProfile.mock.calls[0][0];
    expect(updateProfile({ ...profile })).toEqual({ name: "Ada" });

    screen.rerender({ profile: { name: "Ada" }, setProfile });
    expect(buttonByText("Remove photo")).toBeUndefined();
    screen.unmount();
  });
});

describe("Settings design system", () => {
  it("uses shared value-pill classes for Settings controls", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount(SettingsValuePill, {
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
    const source = readFileSync("src/views/SettingsView.jsx", "utf8");
    expect(source).not.toMatch(/<select\b/);
    expect(source).not.toMatch(/type=["']checkbox["']/);
  });

  it("has no one-off Settings typography or radius classes", () => {
    const source = readFileSync("src/views/SettingsView.jsx", "utf8");
    expect(source).not.toMatch(/\b(?:text-(?:xs|sm|md|lg|xl)|rounded-(?:xl|2xl))\b/);
  });
});
