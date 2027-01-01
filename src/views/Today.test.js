/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Today } from "./Today";

const defaultData = {
  tasks: [],
  medications: [],
  backlog: [],
  mealRoutines: [],
  freeSlots: [],
  syncState: "Local only",
};

const mount = (data = {}, actions = {}) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(createElement(Today, {
    data: { ...defaultData, ...data },
    actions: {
      ...Object.fromEntries([
      "onQuickAdd", "onVoice", "onTake", "onSkip", "onComplete", "onOpenTask", "onAutoSchedule",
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

describe("Today layout", () => {
  it("keeps Quick Add and omits the duplicate completion card and settings button", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount();

    expect(screen.container.textContent).toContain("Quick Add");
    expect(screen.container.textContent).toContain("Local only");
    expect(screen.container.textContent).not.toContain("tasks completed");
    expect(screen.container.querySelector('[aria-label="Settings"]')).toBeNull();
    screen.unmount();
  });

  it("renders a compact task card with a category accent, left time, and check-circle completion", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onComplete = vi.fn();
    const screen = mount({
      tasks: [{
        id: "PT001-a3f0",
        cat: "Personal",
        title: "Focus session",
        notes: "Deep work",
        t: 570,
        dur: 90,
        pri: "High",
        isDone: false,
      }],
    }, { onComplete });
    const completeButton = screen.container.querySelector('[aria-label="Mark complete: Focus session"]');
    const taskCard = completeButton.closest(".zs-card");

    expect(screen.container.textContent).toContain("09:30 AM");
    expect(taskCard.className).toContain("min-h-[58px]");
    expect(taskCard.style.borderLeft).toContain("rgb(37, 99, 235)");
    expect(taskCard.textContent).toContain("Deep work · 90 min");
    expect(taskCard.textContent).not.toContain("Mark done");
    act(() => completeButton.click());
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ id: "PT001-a3f0" }));
    screen.unmount();
  });

  it("keeps medication actions inline with coral styling and slim meal/free-slot rows", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount({
      mealRoutines: [{ slot: "BREAKFAST", label: "Breakfast", minutes: 480 }],
      medications: [{
        id: "med-1",
        name: "Metformin",
        dose: "500mg",
        meal: "Breakfast",
        mealRelation: "After Breakfast",
        off: 30,
        at: 510,
      }],
      freeSlots: [{ start_epoch: 1000, end_epoch: 2800, startMinute: 600 }],
    });
    const take = Array.from(screen.container.querySelectorAll("button")).find((button) => button.textContent === "Take");
    const skip = Array.from(screen.container.querySelectorAll("button")).find((button) => button.textContent === "Skip");
    const medicationCard = take.closest(".zs-card");
    const mealStrip = screen.container.querySelector(".min-h-8.rounded-lg");
    const freeSlot = screen.container.querySelector(".border-dashed");

    expect(medicationCard.style.borderLeft).toContain("rgb(239, 68, 68)");
    expect(medicationCard.textContent).toContain("After Breakfast (30 min after)");
    expect(take.className).toContain("h-7");
    expect(skip.className).toContain("h-7");
    expect(mealStrip.className).toContain("min-h-8");
    expect(freeSlot.className).toContain("min-h-9");
    expect(freeSlot.textContent).toContain("+ Auto-Schedule");
    expect(screen.container.textContent).not.toContain("Mark done");
    screen.unmount();
  });

  it("renders medication-type Health tasks with Take and Skip instead of a completion circle", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount({
      tasks: [{
        id: "HC001-a3f0",
        code: "HC",
        cat: "Health",
        title: "Take vitamins",
        notes: "After breakfast",
        t: 480,
        dur: 5,
      }],
    });
    const take = Array.from(screen.container.querySelectorAll("button")).find((button) => button.textContent === "Take");
    const medicationCard = take.closest(".zs-card");

    expect(medicationCard.style.borderLeft).toContain("rgb(239, 68, 68)");
    expect(medicationCard.textContent).toContain("After breakfast");
    expect(screen.container.querySelector('[aria-label="Mark complete: Take vitamins"]')).toBeNull();
    expect(Array.from(medicationCard.querySelectorAll("button")).some((button) => button.textContent === "Skip")).toBe(true);
    screen.unmount();
  });
});
