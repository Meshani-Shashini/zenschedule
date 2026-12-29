/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NotificationSettingsCard, ProfilePhotoRemoval, SettingsView } from "./SettingsView";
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
  window.history.replaceState(null, "", window.location.href);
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

  it("keeps reminder details collapsed behind a 44px info control", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount(NotificationSettingsCard, notificationProps());
    const paddedSections = screen.container.querySelectorAll(".zs-settings-section--notification-padded");

    expect(paddedSections).toHaveLength(1);
    expect(paddedSections[0].querySelector(".zs-accordion__header")).not.toBeNull();
    const info = screen.container.querySelector('[aria-label="Show reminder details"]');
    expect(info?.style.getPropertyValue("--zs-icon-size")).toBe("44px");
    expect(screen.container.textContent).not.toContain("A PWA cannot reliably run");
    act(() => info.click());
    expect(screen.container.textContent).toContain("A PWA cannot reliably run");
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

const settingsProps = () => {
  const noop = () => {};
  return {
    data: {
      CURS: ["USD"],
      DEFAULT_WH: { start: 540, end: 1020 },
      REM_DEF: { Personal: 15 },
      REM_OPTS: [[15, "15 minutes"]],
      autoRead: false,
      autoLockMinutes: 5,
      baseCur: "USD",
      bioAvail: false,
      bioOn: false,
      effSpan: 480,
      effWH: { start: 540, end: 1020 },
      emg: {},
      fmt: (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`,
      fontSize: "medium",
      hideDetailsOnLockScreen: true,
      hideTaskNotesOnLockScreen: true,
      hm: () => "8h",
      isOverridden: false,
      lockRemain: 0,
      native: false,
      nativePermission: "unsupported",
      notifOn: false,
      padBusy: false,
      padErr: "",
      padShake: false,
      padVal: "",
      perm: "default",
      pin: false,
      profile: { name: "Ada Lovelace" },
      remDef: { Personal: 15 },
      repLock: false,
      restE: 6,
      restS: 22,
      secLen: 4,
      setLock: false,
      setup: null,
      triggerStatus: "",
      triggerSupported: false,
      vaultActive: false,
      workHrs: { start: 540, end: 1020 },
    },
    actions: {
      backupJson: noop,
      changeVaultPassphrase: noop,
      chooseMode: noop,
      clearAll: noop,
      disableDeviceEncryption: noop,
      enableDeviceEncryption: noop,
      openNativeSettings: noop,
      setHideTaskNotesOnLockScreen: noop,
      testNotif: noop,
      p2: (value) => String(value).padStart(2, "0"),
      padPress: noop,
      removePin: noop,
      resetPad: noop,
      restoreJson: noop,
      setAutoRead: noop,
      setAutoLockMinutes: noop,
      setBaseCur: noop,
      setBrowserNotifications: noop,
      setEmgO: noop,
      setFontSize: noop,
      setHideDetailsOnLockScreen: noop,
      setIsOverridden: noop,
      setMCur: noop,
      setNotifO: noop,
      setPadVal: noop,
      setProfile: noop,
      setRemDef: noop,
      setRepLock: noop,
      setRestE: noop,
      setRestS: noop,
      setSetLock: noop,
      setSetup: noop,
      setWorkHrs: noop,
      setWhPart: noop,
      setupDone: noop,
    },
  };
};

describe("Edit profile sheet", () => {
  it("opens directly from the main screen and keeps profile pickers full-width", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount(SettingsView, settingsProps());
    const profileButton = screen.container.querySelector('button[aria-label="Edit profile"]');

    act(() => profileButton.click());

    const sheet = screen.container.querySelector(".zs-profile-sheet");
    expect(sheet.querySelector(".zs-settings-field__label").textContent).toBe("Name");
    expect(sheet.querySelector('input[type="date"]')).not.toBeNull();
    expect([...sheet.querySelectorAll(".zs-profile-field-picker")])
      .toHaveLength(3);
    expect([...sheet.querySelectorAll(".zs-profile-picker-field__label")].map((label) => label.textContent))
      .toEqual(["Gender (optional)", "Language", "Timezone"]);
    screen.unmount();
  });
});

describe("Settings sub-screens", () => {
  it("opens a section and returns to the main screen on browser back", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount(SettingsView, settingsProps());
    const preferences = [...screen.container.querySelectorAll("button")]
      .find((button) => button.textContent.includes("Preferences"));

    expect(screen.container.querySelector(".zs-settings-profile-header__avatar")).not.toBeNull();
    expect(screen.container.querySelectorAll(".zs-settings-navigation .zs-settings-row"))
      .toHaveLength(5);
    act(() => preferences.click());
    expect(screen.container.querySelector(".zs-settings-page-header h2").textContent)
      .toBe("Preferences");

    act(() => window.dispatchEvent(new PopStateEvent("popstate")));
    expect(screen.container.querySelector(".zs-settings-page-header")).toBeNull();
    expect(screen.container.querySelector(".zs-settings-navigation")).not.toBeNull();
    screen.unmount();
  });

  it("returns to the main screen on an Android back event", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount(SettingsView, settingsProps());
    const historyBack = vi.spyOn(window.history, "back").mockImplementation(() => {});
    const security = [...screen.container.querySelectorAll("button")]
      .find((button) => button.textContent.includes("Security"));

    act(() => security.click());
    act(() => document.dispatchEvent(new Event("backbutton", { cancelable: true })));

    expect(screen.container.querySelector(".zs-settings-navigation")).not.toBeNull();
    expect(historyBack).toHaveBeenCalledOnce();
    screen.unmount();
  });
});

describe("Settings compact layouts", () => {
  it("keeps the emergency summary on one line and uses a separate rest-period row", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const { data, actions } = settingsProps();
    data.emg = { blood: "O+", allergies: "Peanuts, shellfish", conditions: "Asthma" };
    const screen = mount(SettingsView, { data, actions });
    const emergencySubtitle = screen.container.querySelector(".zs-settings-row--emergency .zs-list-row__subtitle");

    expect(emergencySubtitle).not.toBeNull();
    expect(screen.container.querySelector(".zs-settings-profile-header__edit")?.textContent).toBe("Edit");
    act(() => [...screen.container.querySelectorAll(".zs-settings-navigation .zs-settings-row")]
      .find((row) => row.textContent.includes("Preferences")).click());
    const restPeriod = screen.container.querySelector(".zs-settings-row--rest-period .zs-list-row");

    expect(restPeriod.querySelector(".zs-list-row__title").textContent).toBe("Rest period");
    expect(restPeriod.querySelector(".zs-list-row__right").textContent).toContain("22:00");
    screen.unmount();
  });

  it("shows a single browser-notification status and keeps background support in its row", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount(NotificationSettingsCard, notificationProps({
      triggerStatus: "Browser notifications are off.",
    }));

    expect(screen.container.textContent.match(/Browser notifications are off/g)).toBeNull();
    expect(screen.container.querySelector(".zs-settings-notification-status .zs-badge")?.textContent).toBe("Not enabled");
    expect(screen.container.querySelector(".zs-settings-row__wrap .zs-list-row__title")?.textContent).toBe("Browser notifications");
    expect(screen.container.textContent).toContain("Background reminders");
    screen.unmount();
  });

  it("expands encryption from one row while keeping the recovery warning visible", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount(SettingsView, settingsProps());
    const dataRow = [...screen.container.querySelectorAll(".zs-settings-navigation .zs-settings-row")]
      .find((row) => row.textContent.includes("Data"));

    act(() => dataRow.click());
    expect(screen.container.querySelectorAll(".zs-settings-row").length).toBeGreaterThan(0);
    const encryptRow = [...screen.container.querySelectorAll(".zs-settings-row")]
      .find((row) => row.textContent.includes("Encrypt data on this device"));

    expect(encryptRow.getAttribute("aria-expanded")).toBe("false");
    expect(screen.container.textContent).toContain("Forgotten passphrases cannot be recovered.");
    expect(screen.container.querySelectorAll(".zs-settings-field__label").length).toBe(0);
    act(() => encryptRow.click());

    expect(screen.container.querySelectorAll(".zs-settings-field__label").length).toBe(1);
    expect(screen.container.querySelector(".zs-settings-field__label").textContent).toBe("Vault passphrase");
    expect(screen.container.textContent).toContain("Forgotten passphrases cannot be recovered.");
    screen.unmount();
  });

  it("opens PIN setup from the Set PIN row", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const { data, actions } = settingsProps();
    actions.setSetup = vi.fn();
    const screen = mount(SettingsView, { data, actions });
    const security = [...screen.container.querySelectorAll(".zs-settings-navigation .zs-settings-row")]
      .find((row) => row.textContent.includes("Security"));

    act(() => security.click());
    const setPin = [...screen.container.querySelectorAll(".zs-settings-row")]
      .find((row) => row.textContent.trim() === "Set PIN");
    expect(setPin).not.toBeNull();
    act(() => setPin.click());

    expect(actions.setSetup).toHaveBeenCalledWith({ stage: "enter", first: "", len: 4 });
    screen.unmount();
  });
});
