import { beforeEach, describe, expect, it, vi } from "vitest";

const { deleteRow, insertRow, query, syncNativeMedicationReminders, updateRow } = vi.hoisted(() => ({
  deleteRow: vi.fn(),
  insertRow: vi.fn(),
  query: vi.fn(),
  syncNativeMedicationReminders: vi.fn(),
  updateRow: vi.fn(),
}));

vi.mock("./db", () => ({ createUuid: () => "uuid-test", deleteRow, insertRow, query, updateRow }));
vi.mock("./nativeReminders", () => ({ syncNativeMedicationReminders }));

import { calculateMedicationTime, cascadeMealRoutineUpdate, recordMedicationTake } from "./medications";

beforeEach(() => {
  vi.resetAllMocks();
  syncNativeMedicationReminders.mockResolvedValue(true);
});

describe("meal routine cascade and dose stock", () => {
  it("recalculates before/after meal times and reschedules native alerts", async () => {
    query.mockResolvedValueOnce([{ meal_slot: "BREAKFAST" }])
      .mockResolvedValueOnce([
        { id: "before", meal_relation: "BEFORE_MEAL" },
        { id: "after", meal_relation: "AFTER_MEAL" },
      ])
      .mockResolvedValueOnce([{ id: "before" }, { id: "after" }]);
    await cascadeMealRoutineUpdate("breakfast", "08:00", 30);
    expect(calculateMedicationTime("08:00", "BEFORE_MEAL", 30)).toBe("07:30");
    expect(calculateMedicationTime("08:00", "AFTER_MEAL", 30)).toBe("08:30");
    expect(updateRow).toHaveBeenCalledWith("medication_schedules", "id", "before", {
      calculated_time: "07:30",
      updated_at: expect.any(Number),
    });
    expect(updateRow).toHaveBeenCalledWith("medication_schedules", "id", "after", {
      calculated_time: "08:30",
      updated_at: expect.any(Number),
    });
    expect(syncNativeMedicationReminders).toHaveBeenCalledWith([{ id: "before" }, { id: "after" }]);
  });

  it("does not wait for native reminder synchronization to finish", async () => {
    query.mockResolvedValueOnce([{ meal_slot: "LUNCH" }])
      .mockResolvedValueOnce([{ id: "med-1", meal_relation: "BEFORE_MEAL" }])
      .mockResolvedValueOnce([{ id: "med-1" }]);
    syncNativeMedicationReminders.mockReturnValue(new Promise(() => {}));

    await expect(cascadeMealRoutineUpdate("LUNCH", "13:30", 45)).resolves.toMatchObject({
      mealSlot: "LUNCH",
      medications: [{ id: "med-1", calculated_time: "12:45" }],
    });
  });

  it("decrements pills and adds one refill task when stock reaches the threshold", async () => {
    query.mockResolvedValueOnce([{
      id: "med-1",
      medicine_name: "Metformin",
      dose_amount: "500mg",
      current_stock: 6,
      refill_threshold: 5,
    }]).mockResolvedValueOnce([]);
    await recordMedicationTake("med-1", 1_800_000);
    expect(updateRow).toHaveBeenCalledWith("medication_schedules", "id", "med-1", {
      current_stock: 5,
      updated_at: 1_800_000,
    });
    expect(insertRow).toHaveBeenCalledWith("dynamic_tasks", "id", expect.objectContaining({
      title: "Refill Metformin (5 doses remaining)",
      entry_type: "TASK",
      priority: "HIGH",
    }));
  });

  it("creates a refill task when the starting stock is already at the refill threshold", async () => {
    query.mockResolvedValueOnce([{
      id: "med-1",
      medicine_name: "Metformin",
      dose_amount: "500mg",
      current_stock: 5,
      refill_threshold: 5,
    }]).mockResolvedValueOnce([]);
    await recordMedicationTake("med-1", 1_800_000);
    expect(updateRow).toHaveBeenCalledWith("medication_schedules", "id", "med-1", {
      current_stock: 4,
      updated_at: 1_800_000,
    });
    expect(insertRow).toHaveBeenCalledWith("dynamic_tasks", "id", expect.objectContaining({
      title: "Refill Metformin (4 doses remaining)",
      entry_type: "TASK",
    }));
  });

  it("does not duplicate an active refill task", async () => {
    query.mockResolvedValueOnce([{
      id: "med-1",
      medicine_name: "Metformin",
      dose_amount: "500mg",
      current_stock: 2,
      refill_threshold: 5,
    }]).mockResolvedValueOnce([{ id: "existing-refill" }]);
    const result = await recordMedicationTake("med-1", 1_800_000);
    expect(result.refillTaskId).toBeNull();
    expect(insertRow).toHaveBeenCalledTimes(1);
    expect(insertRow).toHaveBeenCalledWith("medication_logs", "id", expect.any(Object));
  });
});
