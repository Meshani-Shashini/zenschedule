import { describe, expect, it } from "vitest";
import { generateContextualChips, predictGhostMask, tokenizeQuickAdd } from "./quickAddParser";

describe("Quick Add tokenizer", () => {
  const now = new Date(2026, 11, 31, 8, 0);

  it("extracts medication, meal, date/time, and duration token groups", () => {
    const result = tokenizeQuickAdd("Metformin 500mg after breakfast tomorrow at 5pm for 2 hours", { now });
    expect(result.tokens).toMatchObject({
      medication: { medicine_name: "Metformin", dose_amount: "500mg" },
      meal: { meal_relation: "AFTER_MEAL", meal_slot: "BREAKFAST" },
      dateTime: { date: "2027-01-01", minutes: 1020, meridiem: "pm" },
      duration: { magnitude: 2, unit: "hours", minutes: 120 },
    });
    expect(result.scheduled).toBe(true);
  });

  it("recognizes each token group independently", () => {
    expect(tokenizeQuickAdd("Metformin 500mg", { now }).tokens.medication)
      .toEqual({ medicine_name: "Metformin", dose_amount: "500mg" });
    expect(tokenizeQuickAdd("take before lunch", { now }).tokens.meal)
      .toEqual({ meal_relation: "BEFORE_MEAL", meal_slot: "LUNCH" });
    expect(tokenizeQuickAdd("take at bedtime", { now }).tokens.meal)
      .toEqual({ meal_relation: "WITH_MEAL", meal_slot: "BEDTIME" });
    expect(tokenizeQuickAdd("review tomorrow at 5pm", { now }).tokens.dateTime)
      .toMatchObject({ date: "2027-01-01", minutes: 1020, meridiem: "pm" });
    expect(tokenizeQuickAdd("focus for 45 mins", { now }).tokens.duration)
      .toEqual({ magnitude: 45, unit: "mins", minutes: 45 });
  });

  it.each([
    ["Panadol 02 after breakfast", "Panadol", "2 tablets", "BREAKFAST", "AFTER_MEAL"],
    ["Vitamin B12 1 after lunch", "Vitamin B12", "1 tablet", "LUNCH", "AFTER_MEAL"],
    ["Vitamin B 12 1 after lunch", "Vitamin B 12", "1 tablet", "LUNCH", "AFTER_MEAL"],
    ["Omega 3 1000mg with dinner", "Omega 3", "1000mg", "DINNER", "WITH_MEAL"],
    ["Augmentin 625 after breakfast", "Augmentin", "625mg", "BREAKFAST", "AFTER_MEAL"],
    ["CoQ10 100 after dinner", "CoQ10", "100mg", "DINNER", "AFTER_MEAL"],
  ])("parses numeric medication doses without consuming numbered names: %s", (text, name, dose, slot, relation) => {
    const result = tokenizeQuickAdd(text, { now });
    expect(result.tokens.medication).toEqual({ medicine_name: name, dose_amount: dose });
    expect(result.tokens.meal).toEqual({ meal_slot: slot, meal_relation: relation });
  });

  it("parses short clocks and keeps unscheduled input assigned to the next work window", () => {
    const result = tokenizeQuickAdd("Call Sam for 30 mins", {
      now: new Date(2026, 11, 31, 19, 0),
      workHoursStart: "09:00",
      workHoursEnd: "18:00",
    });
    expect(result.tokens.duration.minutes).toBe(30);
    expect(result.tokens.medication).toBeNull();
    expect(result.scheduled).toBe(false);
    expect(result.fallbackWindow).toEqual({ date: "2027-01-01", minutes: 540 });
    expect(tokenizeQuickAdd("meet tomorrow at 8:30am", { now }).tokens.dateTime.minutes).toBe(510);
  });

  it("predicts inline suffixes and generates the contextual suggestions", () => {
    expect(predictGhostMask("Metformin 500mg af")).toBe("ter breakfast daily");
    expect(predictGhostMask("take be")).toBe("fore breakfast");
    expect(predictGhostMask("take wi")).toBe("th breakfast");
    expect(generateContextualChips()).toEqual([
      "before breakfast",
      "after breakfast",
      "after lunch",
      "after dinner",
      "with breakfast",
      "due Friday 5pm",
    ]);
  });
});
