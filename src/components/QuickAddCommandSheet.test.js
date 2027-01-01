/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QuickAddCommandSheet } from "./QuickAddCommandSheet";

const mount = (props = {}) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(createElement(QuickAddCommandSheet, {
    open: true,
    existingTasks: [],
    selectedDate: "2027-01-01",
    todayDate: "2027-01-01",
    theme: "dark",
    onClose: () => {},
    onSave: () => {},
    onAutoSchedule: () => null,
    onVoice: () => {},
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

const changeValue = (element, value) => {
  const prototype = element instanceof HTMLInputElement
    ? HTMLInputElement.prototype
    : HTMLTextAreaElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(prototype, "value").set.call(element, value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

afterEach(() => {
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  document.body.innerHTML = "";
});

describe("QuickAddCommandSheet", () => {
  it("shows a live Auto ID pill, ten shortcode chips, and defaults to PT", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount({ existingTasks: [{ id: "PT004-a3f0", title: "Older task" }] });

    expect(screen.container.querySelector('[aria-label^="Auto ID PT005-"]')).not.toBeNull();
    expect(screen.container.querySelectorAll('[aria-label="Shortcode categories"] button')).toHaveLength(10);
    expect(screen.container.querySelector('[aria-pressed="true"]').textContent).toContain("=PT");
    expect(screen.container.querySelector('[aria-label="Title"]').placeholder).toBe("e.g. Dinner with friends");
    expect(screen.container.textContent).toContain("Plan weekend");
    expect(screen.container.querySelector("textarea")).toBeNull();
    screen.unmount();
  });

  it("changes category without changing the title and restores category suggestions after clearing", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount();
    const title = screen.container.querySelector('[aria-label="Title"]');
    changeValue(title, "Keep this title");

    const healthChip = Array.from(screen.container.querySelectorAll('[aria-label="Shortcode categories"] button'))
      .find((button) => button.textContent.includes("=HC"));
    act(() => healthChip.click());
    expect(title.value).toBe("Keep this title");
    expect(title.placeholder).toBe("e.g. Metformin 500mg after breakfast");
    expect(screen.container.querySelector('[aria-label="Notes (optional)"]')).not.toBeNull();
    expect(screen.container.querySelector('[aria-label="Title suggestions"]')).toBeNull();

    act(() => screen.container.querySelector('[aria-label="Clear title"]').click());
    expect(screen.container.querySelector('[aria-label="Title suggestions"]').textContent).toContain("Take medication");
    screen.unmount();
  });

  it("saves structured task details without a shortcode prefix in the title", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onSave = vi.fn();
    const screen = mount({ onSave });
    changeValue(screen.container.querySelector('[aria-label="Title"]'), "  Dinner with friends  ");
    changeValue(screen.container.querySelector('[aria-label="Notes (optional)"]'), "bring dessert");
    const saveButton = Array.from(screen.container.querySelectorAll("button"))
      .find((button) => button.textContent === "Add Task");
    act(() => saveButton.click());

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
      code: "PT",
      title: "Dinner with friends",
      notes: "bring dessert",
      date: "2027-01-01",
      duration: 30,
      priority: "Medium",
      id: expect.stringMatching(/^PT001-[a-z0-9]{4}$/),
    }));
    screen.unmount();
  });

  it("uses the light palette and exposes date, duration, and priority controls", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount({ theme: "light" });

    expect(screen.container.querySelector('[aria-label="Choose date, Today"]')).not.toBeNull();
    expect(screen.container.querySelector('[aria-label="Choose time"]')).not.toBeNull();
    expect(screen.container.querySelector('[aria-label="Duration 30 minutes, change"]')).not.toBeNull();
    expect(screen.container.querySelector('[aria-label="Priority Medium, change"]')).not.toBeNull();
    expect(screen.container.querySelector('[aria-label="Title"]').style.color).toBe("rgb(15, 23, 42)");
    screen.unmount();
  });

  it("offers auto-scheduling from the existing time picker", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onAutoSchedule = vi.fn(() => ({ date: "2027-01-02", time: 600 }));
    const screen = mount({ onAutoSchedule });
    act(() => screen.container.querySelector('[aria-label="Choose time"]').click());

    const autoButton = Array.from(document.body.querySelectorAll("button"))
      .find((button) => button.textContent === "Auto-Schedule");
    expect(autoButton).not.toBeUndefined();
    act(() => autoButton.click());
    expect(onAutoSchedule).toHaveBeenCalledWith("2027-01-01", 30);
    expect(screen.container.querySelector('[aria-label="Choose date, Tomorrow"]')).not.toBeNull();
    screen.unmount();
  });
});
