import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ledgerTotals } from "../lib/shopping";
import { createTombstonedCollection } from "../lib/tombstones";
import { toggleHabitDate, useFinance } from "./useFinance";

const renderFinance = (saved) => {
  let state;
  const Probe = () => {
    state = useFinance(saved);
    return null;
  };
  renderToStaticMarkup(createElement(Probe));
  return state;
};

const makeCollection = (initialItems, clock) => {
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

describe("useFinance tombstoned ledger", () => {
  it("exposes active rows to calculations and raw rows for persistence", () => {
    const active = { id: "active", amt: 25, inc: false, credit: true, updatedAt: 10, deleted: false };
    const deleted = { id: "deleted", amt: 900, inc: true, credit: false, updatedAt: 11, deleted: true };
    const state = renderFinance({
      ledger: [active, deleted],
      habits: [],
      goals: [],
      surplus: 0,
    });

    expect(state.ledger).toEqual([active]);
    expect(state.rawLedger).toEqual([active, deleted]);
    expect(ledgerTotals(state.ledger)).toEqual({ income: 0, expenses: 25, creditUsed: 25, net: -25 });
  });
});

describe("useFinance tombstoned habits and goals", () => {
  it("stamps a habit when toggling today's log entry", () => {
    const state = makeCollection([
      { id: "h1", name: "Read", log: [], updatedAt: 10, deleted: false },
    ], () => 20);

    state.current.set((habits) => toggleHabitDate(habits, "h1", "2026-12-14"));
    expect(state.current.items[0]).toMatchObject({
      id: "h1",
      log: ["2026-12-14"],
      updatedAt: 20,
      deleted: false,
    });
  });

  it("keeps tombstoned defaults absent after reload and excludes deleted goals from surplus recovery", () => {
    const rawHabits = [
      { id: "h1", name: "Drink water", log: [], updatedAt: 10, deleted: true },
      { id: "h2", name: "Workout", log: [], updatedAt: 11, deleted: true },
      { id: "h3", name: "Read", log: [], updatedAt: 12, deleted: true },
    ];
    const rawGoals = [
      { id: "g1", name: "Buy Laptop", target: 100, saved: 50, updatedAt: 13, deleted: true },
      { id: "active", name: "Active goal", target: 100, saved: 120, updatedAt: 14, deleted: false },
    ];
    const firstLoad = renderFinance({
      habits: rawHabits,
      goals: rawGoals,
      surplus: 5,
      ledger: [],
    });

    expect(firstLoad.habits).toEqual([]);
    expect(firstLoad.goals).toEqual([{ ...rawGoals[1], saved: 100 }]);
    expect(firstLoad.surplus).toBe(25);

    const reloaded = renderFinance({
      habits: firstLoad.rawHabits,
      goals: firstLoad.rawGoals,
      surplus: firstLoad.surplus,
      ledger: [],
    });
    expect(reloaded.habits).toEqual([]);
    expect(reloaded.goals.map((goal) => goal.id)).toEqual(["active"]);
  });

  it("returns an active goal's savings to surplus when its row is tombstoned", () => {
    const goal = { id: "g1", saved: 40, target: 100, updatedAt: 10, deleted: false };
    const state = makeCollection([goal], () => 20);
    let surplus = 5;

    surplus += goal.saved;
    state.current.set((goals) => goals.filter((item) => item.id !== goal.id));

    expect(surplus).toBe(45);
    expect(state.current.items).toEqual([]);
    expect(state.current.rawItems[0]).toMatchObject({ updatedAt: 20, deleted: true });
  });

  it("stamps edited goal allocations and only distributes across active goal rows", () => {
    const active = { id: "active", target: 50, saved: 0, updatedAt: 10, deleted: false };
    const removed = { id: "removed", target: 100, saved: 0, updatedAt: 11, deleted: true };
    const state = makeCollection([active, removed], () => 20);
    const goals = state.current.items;
    const allocation = 60;
    const first = goals[0];
    const firstAmount = Math.min(first.target - first.saved, allocation);
    const overflow = allocation - firstAmount;

    state.current.set((items) => items.map((item) => item.id === first.id
      ? { ...item, saved: item.saved + firstAmount }
      : item));

    expect(overflow).toBe(10);
    expect(state.current.items).toEqual([{ ...active, saved: 50, updatedAt: 20 }]);
    expect(state.current.rawItems.find((item) => item.id === "removed")).toEqual(removed);
  });
});

describe("checklist clear-completed tombstones", () => {
  it("clears active completed checks and reactivates them on undo", () => {
    const clockValues = [20, 30];
    const collection = makeCollection([
      { id: "done", text: "Done", done: true, updatedAt: 10, deleted: false },
      { id: "open", text: "Open", done: false, updatedAt: 11, deleted: false },
    ], () => clockValues.shift());
    const completed = collection.current.items.filter((check) => check.done);

    collection.current.set((checks) => checks.filter((check) => !completed.some((item) => item.id === check.id)));
    expect(collection.current.items.map((check) => check.id)).toEqual(["open"]);
    expect(collection.current.rawItems.find((check) => check.id === "done"))
      .toMatchObject({ updatedAt: 20, deleted: true });

    collection.current.set((checks) => [...checks, ...completed]);
    expect(collection.current.items.map((check) => check.id)).toEqual(["open", "done"]);
    expect(collection.current.items.find((check) => check.id === "done"))
      .toMatchObject({ updatedAt: 30, deleted: false });
  });
});
