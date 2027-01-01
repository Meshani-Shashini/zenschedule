/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const { deleteRow, insertRow, query, updateRow } = vi.hoisted(() => ({
  deleteRow: vi.fn(),
  insertRow: vi.fn(),
  query: vi.fn(),
  updateRow: vi.fn(),
}));

vi.mock("../lib/db", () => ({
  createUuid: () => "a9dc5c68-8528-4b79-a3d8-d602e6cead11",
  deleteRow,
  insertRow,
  query,
  updateRow,
}));

import { useHealth } from "./useHealth";

afterEach(() => {
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  document.body.innerHTML = "";
  vi.resetAllMocks();
});

describe("useHealth quick medication add", () => {
  it("adds a daily medication to React schedules immediately and persists a journaled SQLite row", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    insertRow.mockResolvedValue("a9dc5c68-8528-4b79-a3d8-d602e6cead11");
    let health;
    const Harness = () => {
      health = useHealth({
        saved: { medications: [], freq: {} },
        selectedDate: "2027-01-01",
        today: "2027-01-01",
        meals: [["Breakfast", 0]],
        days: ["M", "T", "W", "T", "F", "S", "S"],
        flash: vi.fn(),
        startSnack: vi.fn(),
      });
      return null;
    };
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(createElement(Harness)));

    let result;
    act(() => {
      result = health.addQuickMedication({
        name: "Metformin",
        dose: "500mg",
        meal: "Breakfast",
        off: 30,
        relation: "AFTER_MEAL",
        currentStock: 30,
        refillThreshold: 5,
        calculatedTime: "08:30",
        frequency: "Daily",
      });
    });

    expect(result).toBe(true);
    expect(health.medications).toMatchObject([{
      id: "a9dc5c68-8528-4b79-a3d8-d602e6cead11",
      name: "Metformin",
      dose: "500mg",
      meal: "Breakfast",
      off: 30,
      total: 30,
      refillThreshold: 5,
    }]);
    expect(health.todayDoses).toMatchObject([{ at: 510, name: "Metformin" }]);
    expect(insertRow).toHaveBeenCalledWith("medication_schedules", "id", expect.objectContaining({
      medicine_name: "Metformin",
      dose_amount: "500mg",
      meal_slot: "BREAKFAST",
      meal_relation: "AFTER_MEAL",
      calculated_time: "08:30",
      current_stock: 30,
      refill_threshold: 5,
      is_active: 1,
      id: "a9dc5c68-8528-4b79-a3d8-d602e6cead11",
    }));

    act(() => root.unmount());
    container.remove();
  });
});
