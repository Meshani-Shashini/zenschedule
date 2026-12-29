/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { createTombstonedCollection } from "../lib/tombstones";
import { HabitsGoalsSheet } from "./HabitsGoalsSheet";

const makeCollection = (items) => {
  let rawItems = items;
  let collection;
  const setRawItems = (update) => {
    rawItems = typeof update === "function" ? update(rawItems) : update;
    collection = createTombstonedCollection(rawItems, setRawItems, () => 200);
  };
  collection = createTombstonedCollection(rawItems, setRawItems, () => 200);
  return {
    get items() {
      return collection.items;
    },
    get rawItems() {
      return collection.rawItems;
    },
    set: (update) => collection.set(update),
  };
};

const mount = ({ habits, goals, surplus = 7 }) => {
  const habitsCollection = makeCollection(habits);
  const goalsCollection = makeCollection(goals);
  let currentSurplus = surplus;
  let undoAction;
  let undoMessage;
  const setSurplus = (update) => {
    currentSurplus = typeof update === "function" ? update(currentSurplus) : update;
  };
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(createElement(HabitsGoalsSheet, {
    data: {
      baseCur: "USD",
      gAdd: {},
      gForm: { name: "", target: "" },
      habits: habitsCollection.items,
      hName: "",
      goals: goalsCollection.items,
      today: "2026-12-28",
      formatAmount: String,
      surplus,
    },
    actions: {
      addGoal: () => {},
      addHabit: () => {},
      allocateGoal: () => {},
      close: () => {},
      removeGoal: (goal) => {
        setSurplus((value) => value + goal.saved);
        goalsCollection.set((items) => items.filter((item) => item.id !== goal.id));
      },
      setGAdd: () => {},
      setGForm: () => {},
      setGoals: goalsCollection.set,
      setHabits: habitsCollection.set,
      setHName: () => {},
      setSurplus,
      startSnack: (message, undo) => {
        undoMessage = message;
        undoAction = undo;
      },
      toggleHabit: () => {},
    },
  })));
  return {
    container,
    habitsCollection,
    goalsCollection,
    get surplus() {
      return currentSurplus;
    },
    get undoMessage() {
      return undoMessage;
    },
    undo: () => act(() => undoAction()),
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
    click: (button) => act(() => button.click()),
  };
};

afterEach(() => {
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  document.body.innerHTML = "";
});

describe("HabitsGoalsSheet delete and undo", () => {
  it("deletes grouped habits directly and restores their streak logs on undo", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const habits = [
      { id: "h1", name: "Read", log: ["2026-12-27"], updatedAt: 100, deleted: false },
      { id: "h2", name: "Read", log: ["2026-12-27"], updatedAt: 101, deleted: false },
    ];
    const screen = mount({ habits, goals: [] });
    const deleteButton = screen.container.querySelector('button[aria-label="Delete Read"]');

    expect(deleteButton).not.toBeNull();
    expect(deleteButton.style.getPropertyValue("--zs-icon-size")).toBe("44px");
    expect(deleteButton.style.color).toBe("var(--red)");
    screen.click(deleteButton);

    expect(screen.undoMessage).toBe("Deleted Read");
    expect(screen.habitsCollection.items).toEqual([]);
    expect(screen.habitsCollection.rawItems.every((habit) => habit.deleted)).toBe(true);

    screen.undo();
    expect(screen.habitsCollection.items.map((habit) => habit.log)).toEqual([
      ["2026-12-27"],
      ["2026-12-27"],
    ]);
    expect(screen.habitsCollection.items.every((habit) => !habit.deleted)).toBe(true);
    screen.unmount();
  });

  it("restores deleted goal savings and reverses the surplus transfer on undo", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const goals = [
      { id: "g1", name: "Trip", target: 100, saved: 35, updatedAt: 100, deleted: false },
      { id: "g2", name: "Trip", target: 100, saved: 35, updatedAt: 101, deleted: false },
    ];
    const screen = mount({ habits: [], goals });
    const goalsTab = [...screen.container.querySelectorAll("button")]
      .find((button) => button.textContent.trim() === "Goals");
    screen.click(goalsTab);
    const deleteButton = screen.container.querySelector('button[aria-label="Delete Trip"]');

    expect(deleteButton).not.toBeNull();
    screen.click(deleteButton);

    expect(screen.undoMessage).toBe("Deleted Trip");
    expect(screen.goalsCollection.items).toEqual([]);
    expect(screen.surplus).toBe(77);

    screen.undo();
    expect(screen.goalsCollection.items.map((goal) => goal.saved)).toEqual([35, 35]);
    expect(screen.goalsCollection.items.every((goal) => !goal.deleted)).toBe(true);
    expect(screen.surplus).toBe(7);
    screen.unmount();
  });
});
