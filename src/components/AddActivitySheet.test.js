/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AddActivitySheet } from "./AddActivitySheet";

const mount = (props = {}) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(createElement(AddActivitySheet, {
    open: true,
    theme: "dark",
    onSelect: () => {},
    onQuickDefaults: () => {},
    onQuickAddText: () => {},
    onVoice: () => {},
    onClose: () => {},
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
  vi.useRealTimers();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  document.body.innerHTML = "";
});

describe("AddActivitySheet", () => {
  it("keeps the center add flow as a ten-category activity picker", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onSelect = vi.fn();
    const screen = mount({ onSelect });
    expect(screen.container.querySelector('[aria-label="What would you like to add?"] h2').textContent)
      .toBe("What would you like to add?");
    expect(screen.container.querySelectorAll(".zs-add-activity-grid > button")).toHaveLength(10);
    expect(screen.container.textContent).toContain("Tap any activity to open specialized forms.");
    expect(screen.container.querySelector(".zs-add-activity-sheet").style.height).toBe("80%");
    act(() => screen.container.querySelector(".zs-add-activity-grid > button").click());
    expect(onSelect).toHaveBeenCalledWith("PT");
    screen.unmount();
  });

  it("routes the Shopping activity card through the shopping category", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onSelect = vi.fn();
    const screen = mount({ onSelect });
    const shoppingCard = Array.from(screen.container.querySelectorAll(".zs-add-activity-grid > button"))
      .find((button) => button.textContent.includes("Shopping"));

    act(() => shoppingCard.click());
    expect(onSelect).toHaveBeenCalledWith("PS");
    screen.unmount();
  });

  it("routes the Health activity card through the health category", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onSelect = vi.fn();
    const screen = mount({ onSelect });
    const healthCard = Array.from(screen.container.querySelectorAll(".zs-add-activity-grid > button"))
      .find((button) => button.textContent.includes("Health"));

    act(() => healthCard.click());
    expect(onSelect).toHaveBeenCalledWith("HC");
    screen.unmount();
  });

  it("uses theme-specific surfaces and restores the cards when typed text is cleared", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount({ theme: "light" });
    const sheet = screen.container.querySelector(".zs-add-activity-sheet");
    const input = screen.container.querySelector('[aria-label="Quick add anything"]');
    expect(sheet.style.background).toBe("rgb(255, 255, 255)");
    expect(sheet.style.borderColor).toBe("rgb(226, 232, 240)");
    expect(input.placeholder).toContain("Metformin 500mg after breakfast");

    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "Pay bill tomorrow");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(screen.container.querySelector(".zs-add-activity-grid")).toBeNull();
    expect(screen.container.querySelector('[aria-live="polite"]').textContent).toContain("Pay bill");

    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(screen.container.querySelectorAll(".zs-add-activity-grid > button")).toHaveLength(10);
    screen.unmount();
  });

  it("sends typed quick add to the existing quick-add flow", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onQuickAddText = vi.fn();
    const screen = mount({ onQuickAddText });
    const input = screen.container.querySelector('[aria-label="Quick add anything"]');
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "Doctor tomorrow at 9am");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => screen.container.querySelector('[aria-live="polite"] button').click());
    expect(onQuickAddText).toHaveBeenCalledWith("Doctor tomorrow at 9am");
    screen.unmount();
  });

  it("opens quick-add defaults after a long press", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
    const onSelect = vi.fn();
    const onQuickDefaults = vi.fn();
    const screen = mount({ onSelect, onQuickDefaults });
    const card = screen.container.querySelector(".zs-add-activity-grid > button");
    act(() => card.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    act(() => vi.advanceTimersByTime(600));
    act(() => card.dispatchEvent(new Event("pointerup", { bubbles: true })));
    act(() => card.click());
    expect(onQuickDefaults).toHaveBeenCalledWith("PT");
    expect(onSelect).not.toHaveBeenCalled();
    screen.unmount();
  });
});
