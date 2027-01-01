/** @vitest-environment jsdom */

import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MedsHub } from "./MedsHub";

const mealRoutines = [
  { slot: "BREAKFAST", baseTime: "08:00", offset: 30 },
  { slot: "LUNCH", baseTime: "13:00", offset: 30 },
  { slot: "DINNER", baseTime: "19:30", offset: 30 },
  { slot: "BEDTIME", baseTime: "22:30", offset: 0 },
];

const medication = {
  id: "med-1",
  name: "Omeprazole",
  dose: "20mg",
  meal: "Breakfast",
  off: -30,
  at: 450,
  calculatedTime: "07:30 AM",
  pillsLeft: 5,
  refillThreshold: 5,
  taken: false,
  skipped: false,
};

const mount = ({ data = {}, actions = {} } = {}) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(createElement(MedsHub, {
    data: {
      mealRoutines,
      medications: [medication],
      adherence: [{ id: "med-1", taken: 4 }],
      dailyProgress: { total: 2, taken: 1, skipped: 0 },
      syncStatus: "All local data saved to Google Drive",
      theme: "light",
      ...data,
    },
    actions: {
      onSaveMeal: async () => true,
      onSaveQuickMedication: async () => true,
      onEditMedication: () => {},
      onTake: () => {},
      onSkip: () => {},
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

const setValue = (input, value) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});

afterEach(() => {
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  document.body.innerHTML = "";
});

describe("MedsHub", () => {
  it.each(["light", "dark", "oled"])("renders the meal grid and medication summary in %s theme", (theme) => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount({ data: { theme } });
    const mealGrid = screen.container.querySelector('[aria-labelledby="meal-times-heading"] .grid');

    expect(screen.container.querySelector("h2").textContent).toBe("Meds & Meals");
    expect(screen.container.querySelector('[aria-label="Meal Times"]')).not.toBeNull();
    expect(mealGrid.style.gridTemplateColumns).toBe("repeat(4, minmax(0px, 1fr))");
    expect(mealGrid.querySelectorAll("button")).toHaveLength(4);
    expect(mealGrid.textContent).toContain("08:00 AM");
    expect(mealGrid.textContent).toContain("01:00 PM");
    expect(mealGrid.textContent).toContain("07:30 PM");
    expect(mealGrid.textContent).toContain("10:30 PM");
    expect(screen.container.textContent).toContain("Active Medication Schedules");
    expect(screen.container.textContent).toContain("Omeprazole 20mg");
    expect(screen.container.textContent).toContain("07:30 AM · 30 min before Breakfast");
    expect(screen.container.textContent).toContain("Pills Left: 5");
    expect(screen.container.textContent).toContain("Refill Soon");
    expect(screen.container.textContent).toContain("Taken 4/7 days this week");
    expect(screen.container.textContent).toContain("Today: 1 of 2 taken");
    expect(screen.container.textContent).toContain("50%");
    expect(screen.container.textContent).toContain("1 dose remaining at 07:30 AM");
    expect(screen.container.firstElementChild.style.paddingBottom).toBe("110px");
    screen.unmount();
  });

  it("saves a meal-time edit through the cascade action", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onSaveMeal = vi.fn(async () => true);
    const screen = mount({ actions: { onSaveMeal } });

    act(() => screen.container.querySelector('[aria-label="Edit Breakfast meal time"]').click());
    setValue(screen.container.querySelector('[aria-label="Meal time"]'), "08:15");
    setValue(screen.container.querySelector('[aria-label="Meal offset in minutes"]'), "45");
    await act(async () => Array.from(screen.container.querySelectorAll("button"))
      .find((button) => button.textContent === "Save Changes").click());

    expect(onSaveMeal).toHaveBeenCalledWith("BREAKFAST", "08:15", 45);
    expect(screen.container.querySelector('[aria-label="Meal Times editor"]')).toBeNull();
    expect(screen.container.textContent).toContain("Updated Breakfast to 08:15 AM");
    screen.unmount();
  });

  it("switches between all meals and immediately updates linked medication time on save", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const linkedMedication = { ...medication, meal: "Lunch", off: -30, calculatedTime: "12:30 PM" };
    const Harness = () => {
      const [routines, setRoutines] = useState(mealRoutines);
      const [medications, setMedications] = useState([linkedMedication]);
      return createElement(MedsHub, {
        data: { mealRoutines: routines, medications, theme: "light" },
        actions: {
          onSaveMeal: (slot, baseTime, offset) => {
            setRoutines((current) => current.map((meal) => meal.slot === slot
              ? { ...meal, baseTime, offset }
              : meal));
            const [hour, minute] = baseTime.split(":").map(Number);
            const base = hour * 60 + minute;
            setMedications((current) => current.map((medicine) => {
              if (medicine.meal.toUpperCase() !== slot) return medicine;
              const direction = medicine.off < 0 ? -1 : medicine.off > 0 ? 1 : 0;
              const nextOffset = direction * offset;
              const scheduled = ((base + nextOffset) % 1440 + 1440) % 1440;
              return {
                ...medicine,
                off: nextOffset,
                calculatedTime: `${String(Math.floor(scheduled / 60)).padStart(2, "0")}:${String(scheduled % 60).padStart(2, "0")}`,
              };
            }));
            return true;
          },
          onAddMedication: () => {},
          onEditMedication: () => {},
          onTake: () => {},
          onSkip: () => {},
        },
      });
    };
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(createElement(Harness)));

    act(() => container.querySelector("button[aria-label='Edit Meal Routine']").click());
    for (const [name, time, offset] of [
      ["Breakfast", "08:00", "30"],
      ["Lunch", "13:00", "30"],
      ["Dinner", "19:30", "30"],
      ["Bedtime", "22:30", "0"],
    ]) {
      act(() => Array.from(container.querySelectorAll('[aria-label="Meal Times editor"] button'))
        .find((button) => button.textContent === name).click());
      expect(container.querySelector('[aria-label="Meal Times editor"] h3').textContent).toBe(`Edit ${name}`);
      expect(container.querySelector('[aria-label="Meal time"]').value).toBe(time);
      expect(container.querySelector('[aria-label="Meal offset in minutes"]').value).toBe(offset);
    }

    act(() => Array.from(container.querySelectorAll('[aria-label="Meal Times editor"] button'))
      .find((button) => button.textContent === "Lunch").click());
    setValue(container.querySelector('[aria-label="Meal time"]'), "13:30");
    setValue(container.querySelector('[aria-label="Meal offset in minutes"]'), "45");
    await act(async () => Array.from(container.querySelectorAll("button"))
      .find((button) => button.textContent === "Save Changes").click());

    expect(container.querySelector('[aria-label="Meal Times editor"]')).toBeNull();
    expect(container.textContent).toContain("Updated Lunch to 01:30 PM");
    expect(container.querySelector('[aria-label="Edit Lunch meal time"]').textContent).toContain("01:30 PM");
    expect(container.querySelector('[aria-label="Edit Lunch meal time"]').textContent).toContain("offset: 45m");
    expect(container.querySelector('[aria-label="Omeprazole medication schedule"]').textContent).toContain("12:45 PM · 45 min before Lunch");
    expect(container.textContent).not.toContain("Saving...");
    act(() => root.unmount());
    container.remove();
  });

  it("clears saving and reports a rejected save", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onSaveMeal = vi.fn(async () => { throw new Error("Write failed"); });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const screen = mount({ actions: { onSaveMeal } });

    act(() => screen.container.querySelector('[aria-label="Edit Breakfast meal time"]').click());
    await act(async () => Array.from(screen.container.querySelectorAll("button"))
      .find((button) => button.textContent === "Save Changes").click());

    expect(screen.container.querySelector('[role="alert"]').textContent).toBe("Write failed");
    expect(screen.container.querySelector('[aria-label="Meal Times editor"]')).not.toBeNull();
    expect(screen.container.textContent).not.toContain("Saving...");
    errorSpy.mockRestore();
    screen.unmount();
  });

  it("ghost-completes a medication, previews its meal time, and adds it to the schedule", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onSaveQuickMedication = vi.fn();
    const Harness = () => {
      const [medications, setMedications] = useState([]);
      const [dailyProgress, setDailyProgress] = useState({ total: 0, taken: 0, skipped: 0 });
      const handleSaveQuickMedication = (input) => {
        onSaveQuickMedication(input);
        const routine = mealRoutines.find((meal) => meal.slot === input.mealSlot);
        const direction = input.relation === "BEFORE_MEAL" ? -1 : input.relation === "AFTER_MEAL" ? 1 : 0;
        const offset = Number(routine.offset) * direction;
        const [hour, minute] = routine.baseTime.split(":").map(Number);
        const scheduled = ((hour * 60 + minute + offset) % 1440 + 1440) % 1440;
        setMedications([{
          id: "med-added",
          name: input.name,
          dose: input.dose,
          meal: routine.slot === "BREAKFAST" ? "Breakfast" : routine.slot,
          off: offset,
          calculatedTime: `${String(Math.floor(scheduled / 60)).padStart(2, "0")}:${String(scheduled % 60).padStart(2, "0")}`,
          pillsLeft: input.currentStock,
          refillThreshold: input.refillThreshold,
          dueToday: true,
        }]);
        setDailyProgress({ total: 1, taken: 0, skipped: 0 });
        return true;
      };
      return createElement(MedsHub, {
        data: { mealRoutines, medications, dailyProgress, theme: "light" },
        actions: {
          onSaveMeal: async () => true,
          onSaveQuickMedication: handleSaveQuickMedication,
          onAddMedication: () => {},
          onEditMedication: () => {},
          onTake: () => {},
          onSkip: () => {},
        },
      });
    };
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(createElement(Harness)));

    act(() => Array.from(container.querySelectorAll("button")).find((button) => button.textContent.includes("Add Med")).click());
    const sheet = container.querySelector('[aria-label="Medication Quick Add"]');
    const overlay = container.querySelector(".zs-add-activity-overlay");
    expect(overlay.classList.contains("absolute")).toBe(true);
    expect(overlay.style.bottom).toBe("calc(var(--nh) + var(--sab))");
    expect(sheet.style.boxSizing).toBe("border-box");
    expect(sheet.style.maxWidth).toBe("100%");
    expect(Array.from(container.querySelectorAll('[aria-label="Medication timing suggestions"] button'))
      .every((button) => button.style.height === "30px" && button.style.minHeight === "30px")).toBe(true);
    const input = container.querySelector('[aria-label="Medication quick add input"]');
    setValue(input, "Metformin 500mg af");
    expect(container.textContent).toContain("Predicting: Metformin 500mg after breakfast daily");
    expect(container.querySelector('[aria-label="Parsed Preview"]').textContent).toContain("Medication: Metformin");

    act(() => Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "after breakfast").click());
    expect(container.querySelector('[aria-label="Medication quick add input"]').value).toBe("Metformin 500mg after breakfast");
    expect(container.querySelector('[aria-label="Parsed Preview"]').textContent).toContain("08:30 AM (After Breakfast)");
    expect(Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Save to Schedule").disabled).toBe(false);

    await act(async () => Array.from(container.querySelectorAll("button"))
      .find((button) => button.textContent === "Save to Schedule").click());

    expect(onSaveQuickMedication).toHaveBeenCalledWith(expect.objectContaining({
      name: "Metformin",
      dose: "500mg",
      mealSlot: "BREAKFAST",
      relation: "AFTER_MEAL",
      currentStock: 30,
      refillThreshold: 5,
    }));
    expect(container.querySelector('[aria-label="Medication Quick Add"]')).toBeNull();
    expect(container.querySelector('[aria-label="Metformin medication schedule"]').textContent).toContain("Metformin 500mg");
    expect(container.textContent).toContain("Today: 0 of 1 taken");
    expect(container.textContent).toContain("Added Metformin to schedule");
    act(() => root.unmount());
    container.remove();
  });

  it("keeps typed text and other parsed fields intact while editing details and dose units", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount({ data: { medications: [] } });
    act(() => Array.from(screen.container.querySelectorAll("button")).find((button) => button.textContent.includes("Add Med")).click());
    expect(screen.container.querySelector('[aria-label="Medication Quick Add"]').textContent).toContain("Timing:With Meal");
    expect(screen.container.querySelector('[aria-label="Medication Quick Add"]').textContent).not.toContain("With Meal (30 min)");
    act(() => screen.container.querySelector('[aria-expanded="false"]').click());
    const quickAddInput = screen.container.querySelector('[aria-label="Medication quick add input"]');
    setValue(quickAddInput, "Panadol 02 after breakfast");

    const titleInput = screen.container.querySelector('[aria-label="Title"]');
    const doseInput = screen.container.querySelector('[aria-label="Dose"]');
    expect(titleInput.value).toBe("Panadol");
    expect(doseInput.value).toBe("2 tablets");

    setValue(doseInput, "1 tablet");
    expect(screen.container.querySelector('[aria-label="Parsed Preview"]').textContent).toContain("Dose: 1 tablet");
    expect(screen.container.querySelector('[aria-label="Parsed Preview"]').textContent).toContain("08:30 AM (After Breakfast)");
    expect(screen.container.querySelector('[aria-label="Meal"]').value).toBe("BREAKFAST");
    expect(screen.container.querySelector('[aria-label="Timing"]').value).toBe("AFTER_MEAL");
    expect(quickAddInput.value).toBe("Panadol 02 after breakfast");

    setValue(titleInput, "Panadol Extra");
    expect(screen.container.querySelector('[aria-label="Parsed Preview"]').textContent).toContain("Medication: Panadol Extra");
    expect(screen.container.querySelector('[aria-label="Parsed Preview"]').textContent).toContain("Dose: 1 tablet");
    expect(quickAddInput.value).toBe("Panadol 02 after breakfast");

    act(() => Array.from(screen.container.querySelectorAll("button")).find((button) => button.textContent === "mg").click());
    expect(screen.container.querySelector('[aria-label="Dose"]').value).toBe("1mg");
    expect(screen.container.querySelector('[aria-label="Parsed Preview"]').textContent).toContain("Medication: Panadol Extra");
    expect(screen.container.querySelector('[aria-label="Meal"]').value).toBe("BREAKFAST");
    expect(screen.container.querySelector('[aria-label="Timing"]').value).toBe("AFTER_MEAL");
    expect(quickAddInput.value).toBe("Panadol 02 after breakfast");
    screen.unmount();
  });

  it("routes add, take, skip, and edit actions", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onEditMedication = vi.fn();
    const onTake = vi.fn();
    const onSkip = vi.fn();
    const screen = mount({ actions: { onEditMedication, onTake, onSkip } });

    act(() => Array.from(screen.container.querySelectorAll("button")).find((button) => button.textContent.includes("Add Med")).click());
    act(() => Array.from(screen.container.querySelectorAll("button")).find((button) => button.textContent === "Take").click());
    act(() => Array.from(screen.container.querySelectorAll("button")).find((button) => button.textContent === "Skip").click());
    act(() => screen.container.querySelector('[aria-label="Edit Omeprazole"]').click());

    expect(screen.container.querySelector('[aria-label="Medication Quick Add"]')).not.toBeNull();
    expect(onTake).toHaveBeenCalledWith(medication);
    expect(onSkip).toHaveBeenCalledWith(medication);
    expect(onEditMedication).toHaveBeenCalledWith(medication);
    screen.unmount();
  });

  it("reflects a taken dose in stock and the daily adherence summary", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const Harness = () => {
      const [medications, setMedications] = useState([{ ...medication, pillsLeft: 6 }]);
      const [dailyProgress, setDailyProgress] = useState({ total: 1, taken: 0, skipped: 0 });
      return createElement(MedsHub, {
        data: { mealRoutines, medications, adherence: [{ id: "med-1", taken: 3 }], dailyProgress, theme: "dark" },
        actions: {
          onSaveMeal: async () => true,
          onAddMedication: () => {},
          onEditMedication: () => {},
          onTake: (row) => {
            setMedications((rows) => rows.map((item) => item.id === row.id ? { ...item, pillsLeft: item.pillsLeft - 1, taken: true } : item));
            setDailyProgress({ total: 1, taken: 1, skipped: 0 });
          },
          onSkip: () => {},
        },
      });
    };
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(createElement(Harness)));

    act(() => Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Take").click());

    expect(container.textContent).toContain("Pills Left: 5");
    expect(container.textContent).toContain("Today: 1 of 1 taken");
    expect(container.textContent).toContain("100%");
    expect(container.textContent).toContain("All doses taken today");
    act(() => root.unmount());
    container.remove();
  });
});
