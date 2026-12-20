/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getVaultDelaySeconds,
  resolveVaultUnlockTheme,
  VaultUnlockScreen,
} from "./VaultProvider";

const mount = (props) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(createElement(VaultUnlockScreen, props)));
  return {
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
};

const setPassphrase = (container, value) => {
  const input = container.querySelector("#vault-passphrase");
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

const submit = async (container) => {
  await act(async () => {
    container.querySelector("form").dispatchEvent(new Event("submit", {
      bubbles: true,
      cancelable: true,
    }));
    await Promise.resolve();
  });
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  document.body.innerHTML = "";
});

describe("VaultUnlockScreen", () => {
  it("shows the safe wrong-passphrase message", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const error = new Error("OperationError");
    error.name = "OperationError";
    const onUnlock = vi.fn().mockRejectedValue(error);
    const screen = mount({ onUnlock, onRestore: vi.fn(), onErase: vi.fn() });

    setPassphrase(screen.container, "bad passphrase");
    await submit(screen.container);

    expect(screen.container.textContent).toContain("Wrong passphrase. Try again.");
    expect(screen.container.querySelector('[role="alert"]').getAttribute("aria-live")).toBe("polite");
    screen.unmount();
  });

  it("calls the unlock flow with the typed passphrase", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onUnlock = vi.fn().mockResolvedValue();
    const screen = mount({ onUnlock, onRestore: vi.fn(), onErase: vi.fn() });

    setPassphrase(screen.container, "correct passphrase");
    await submit(screen.container);

    expect(onUnlock).toHaveBeenCalledWith("correct passphrase");
    expect(screen.container.textContent).not.toContain("Wrong passphrase");
    screen.unmount();
  });

  it("starts a growing delay after five consecutive wrong attempts", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
    const error = new Error("OperationError");
    error.name = "OperationError";
    const onUnlock = vi.fn().mockRejectedValue(error);
    const screen = mount({ onUnlock, onRestore: vi.fn(), onErase: vi.fn() });
    setPassphrase(screen.container, "bad");

    for (let attempt = 0; attempt < 5; attempt++) {
      await submit(screen.container);
    }

    expect(onUnlock).toHaveBeenCalledTimes(5);
    expect(screen.container.textContent).toContain("Try again in 5s");
    expect(screen.container.querySelector("#vault-passphrase").disabled).toBe(true);

    await act(async () => {
      vi.advanceTimersByTime(5000);
      await Promise.resolve();
    });
    expect(screen.container.querySelector("#vault-passphrase").disabled).toBe(false);
    screen.unmount();
  });
});

describe("vault unlock helpers", () => {
  it("uses the saved theme and otherwise follows the system preference", () => {
    const storage = { getItem: vi.fn(() => "oled") };
    const media = vi.fn(() => ({ matches: false }));
    expect(resolveVaultUnlockTheme(storage, media)).toBe("oled");

    storage.getItem.mockReturnValue(null);
    media.mockReturnValue({ matches: true });
    expect(resolveVaultUnlockTheme(storage, media)).toBe("dark");
  });

  it("uses 5, 10, and 30 second growing delays", () => {
    expect(getVaultDelaySeconds(5)).toBe(5);
    expect(getVaultDelaySeconds(10)).toBe(10);
    expect(getVaultDelaySeconds(15)).toBe(30);
  });
});
