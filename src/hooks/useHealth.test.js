import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { medicationRefillNeeded } from "../lib/medications";
import { scheduledMedicationReminderCandidates } from "../lib/reminders";
import { migrate } from "../lib/storage";
import { createTombstonedCollection } from "../lib/tombstones";
import { prepareMedicationScheduleUpdate, useHealth } from "./useHealth";
import { useDataExport } from "./useDataExport";

const renderHealth = (saved) => {
  let state;
  const Probe = () => {
    state = useHealth({
      saved,
      selectedDate: "2026-12-14",
      today: "2026-12-14",
      meals: [["Breakfast", 0], ["Lunch", 120], ["Dinner", 240]],
      days: ["M", "T", "W", "T", "F", "S", "S"],
      flash: vi.fn(),
      startSnack: vi.fn(),
    });
    return null;
  };
  renderToStaticMarkup(createElement(Probe));
  return state;
};

const makeTombstonedCollectionHarness = (initialItems, clock) => {
  let rawItems = initialItems;
  let collection;
  const setRawItems = (update) => {
    rawItems = typeof update === "function" ? update(rawItems) : update;
    collection = createTombstonedCollection(rawItems, setRawItems, clock);
  };
  collection = createTombstonedCollection(rawItems, setRawItems, clock);
  return {
    get current() {
      return collection;
    },
  };
};

describe("useHealth medication tombstones", () => {
  it("creates, edits, deletes, and undoes medication rows without deleting related state", () => {
    const clock = vi.fn().mockReturnValueOnce(10).mockReturnValueOnce(20).mockReturnValueOnce(30).mockReturnValueOnce(40);
    const state = makeTombstonedCollectionHarness([], clock);

    state.current.set((items) => [...items, { id: "med-1", name: "One", days: [1], updatedAt: 1, deleted: false }]);
    expect(state.current.items).toMatchObject([{ id: "med-1", name: "One", updatedAt: 10, deleted: false }]);

    state.current.set((items) => items.map((item) => ({ ...item, name: "Edited" })));
    expect(state.current.items[0]).toMatchObject({ name: "Edited", updatedAt: 20 });

    const taken = { "med-1|2026-12-14": 1 };
    const freq = { "med-1": [1, 0, 0, 0, 0, 0, 0] };
    const consultState = { "med-1": { follow: true } };
    state.current.set((items) => items.filter((item) => item.id !== "med-1"));
    expect(state.current.items).toEqual([]);
    expect(state.current.rawItems[0]).toMatchObject({ id: "med-1", updatedAt: 30, deleted: true });
    expect(taken).toEqual({ "med-1|2026-12-14": 1 });
    expect(freq).toEqual({ "med-1": [1, 0, 0, 0, 0, 0, 0] });
    expect(consultState).toEqual({ "med-1": { follow: true } });

    state.current.set((items) => [...items, state.current.rawItems[0]]);
    expect(state.current.items[0]).toMatchObject({ id: "med-1", updatedAt: 40, deleted: false });
    expect(clock).toHaveBeenCalledTimes(4);
  });

  it("stamps the owning medication when its frequency changes", () => {
    const medication = { id: "med-1", days: [1, 1, 1], updatedAt: 10, deleted: false };
    const change = prepareMedicationScheduleUpdate(
      [medication],
      {},
      "med-1",
      (schedule) => [schedule[0], 0, schedule[2]],
      20,
    );

    expect(change.frequency).toEqual([1, 0, 1]);
    expect(change.medications[0]).toEqual({ ...medication, updatedAt: 20 });
    expect(prepareMedicationScheduleUpdate([medication], {}, "med-1", medication.days, 30)).toBeNull();
  });

  it("restores tombstoned v9 medications but excludes them from health outputs and reminders", () => {
    const active = {
      id: "med-active",
      name: "Active",
      dose: "1",
      meal: "Breakfast",
      off: 0,
      days: [1, 1, 1, 1, 1, 1, 1],
      total: 10,
      day: 10,
      fasting: false,
      refillThreshold: 5,
      updatedAt: 10,
      deleted: false,
    };
    const deleted = { ...active, id: "med-deleted", name: "Deleted", updatedAt: 11, deleted: true };
    const restored = migrate({
      version: 9,
      savedAt: 12,
      medications: [active, deleted],
    }, { medications: [] });
    expect(restored.medications).toEqual([active, deleted]);
    const state = renderHealth({
      ...restored,
      freq: {},
      taken: { "med-deleted|2026-12-14": 1 },
      consultState: { "med-deleted": { follow: true } },
    });

    expect(state.rawMedications).toEqual([active, deleted]);
    expect(state.medications.map((item) => item.id)).toEqual(["med-active"]);
    expect(state.doses.map((item) => item.id)).toEqual(["med-active"]);
    expect(state.todayDoses.map((item) => item.id)).toEqual(["med-active"]);
    expect(state.mealCards.flatMap((meal) => meal.items).map((item) => item.id)).toEqual(["med-active"]);
    expect(state.adherence.map((item) => item.id)).toEqual(["med-active"]);
    expect(medicationRefillNeeded(deleted)).toBe(true);
    expect(state.adherence.some((item) => item.id === "med-deleted")).toBe(false);
    expect(scheduledMedicationReminderCandidates(state.doses, state.freq, state.taken, 0, "2026-12-14")
      .map((item) => item.id)).toEqual(["med-active"]);
    expect(scheduledMedicationReminderCandidates([deleted], {}, {}, 0, "2026-12-14")).toEqual([]);

    let exporter;
    const ExportProbe = () => {
      exporter = useDataExport({
        tasks: [], backlog: [], done: {}, skipped: {}, todayNow: "2026-12-14", nowMin: 540,
        fmt: String, baseCur: "USD", isPaid: () => false, fRows: [], totInc: 0, totExp: 0,
        monthKey: "2026-12", net: 0, budget: 0, doses: state.doses,
        DAYS: ["M", "T", "W", "T", "F", "S", "S"], freq: state.freq, taken: state.taken,
        consultState: state.consultState, taskStatus: () => "Pending", flash: vi.fn(), setExp: vi.fn(),
      });
      return null;
    };
    renderToStaticMarkup(createElement(ExportProbe));
    const medicationRows = exporter.buildRows().med.flat().join(" ");
    expect(medicationRows).toContain("Active");
    expect(medicationRows).not.toContain("Deleted");
  });

  it("adds and deletes vitals through the tombstone collection", () => {
    const times = [20, 30];
    const state = makeTombstonedCollectionHarness([], () => times.shift());
    const vital = { id: "v1", type: "Weight", val: "68 kg", d: "2026-12-14" };

    state.current.set((items) => [...items, vital]);
    expect(state.current.items).toMatchObject([{ ...vital, updatedAt: 20, deleted: false }]);
    state.current.set((items) => items.filter((item) => item.id !== vital.id));

    expect(state.current.items).toEqual([]);
    expect(state.current.rawItems[0]).toMatchObject({ ...vital, updatedAt: 30, deleted: true });

    const health = renderHealth({
      medications: [],
      vitals: state.current.rawItems,
      freq: {},
      taken: {},
    });
    expect(health.vitals).toEqual([]);
    expect(health.rawVitals).toEqual(state.current.rawItems);
  });
});
