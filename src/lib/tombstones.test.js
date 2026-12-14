import { describe, expect, it, vi } from "vitest";
import { createTombstonedCollection, moveBetween } from "./tombstones";

const makeHarness = (initialItems, clock) => {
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

describe("tombstoned collections", () => {
  it("stamps created and edited records, capturing the clock once per update", () => {
    const clock = vi.fn().mockReturnValue(200);
    const state = makeHarness([{ id: "a", name: "Old", updatedAt: 100, deleted: false }], clock);

    state.current.set((items) => [...items, { id: "b", name: "New" }]);
    expect(clock).toHaveBeenCalledTimes(1);
    expect(state.current.rawItems).toEqual([
      { id: "a", name: "Old", updatedAt: 100, deleted: false },
      { id: "b", name: "New", updatedAt: 200, deleted: false },
    ]);

    clock.mockReturnValue(300);
    state.current.set((items) => items.map((item) => item.id === "a" ? { ...item, name: "Edited" } : item));
    expect(clock).toHaveBeenCalledTimes(2);
    expect(state.current.items[0]).toEqual({
      id: "a",
      name: "Edited",
      updatedAt: 300,
      deleted: false,
    });
    expect(state.current.items[1].updatedAt).toBe(200);
  });

  it("tombstones disappeared rows and reactivates an undone row with a fresh timestamp", () => {
    const original = { id: "a", name: "Task", updatedAt: 100, deleted: false };
    const clock = vi.fn().mockReturnValue(200);
    const state = makeHarness([original], clock);

    state.current.set((items) => items.filter((item) => item.id !== "a"));
    expect(state.current.items).toEqual([]);
    expect(state.current.rawItems).toEqual([{ ...original, updatedAt: 200, deleted: true }]);

    clock.mockReturnValue(300);
    state.current.set((items) => [...items, state.current.rawItems[0]]);
    expect(state.current.items).toEqual([{ ...original, updatedAt: 300, deleted: false }]);
  });

  it("does not restamp deep-equal rows on a no-op update", () => {
    const original = {
      id: "a",
      updatedAt: 100,
      deleted: false,
      details: { first: 1, second: [2, 3] },
    };
    const clock = vi.fn().mockReturnValue(200);
    const state = makeHarness([original], clock);
    const rawBefore = state.current.rawItems;

    state.current.set((items) => [{
      details: { second: [2, 3], first: 1 },
      deleted: false,
      updatedAt: 100,
      id: "a",
    }]);

    expect(state.current.rawItems).toBe(rawBefore);
    expect(state.current.items[0].updatedAt).toBe(100);
    expect(clock).toHaveBeenCalledTimes(1);
  });

  it("moves a record between extras and backlog without creating a tombstone, including undo", () => {
    const row = { id: "PT001-a3f0", title: "Task", updatedAt: 100, deleted: false };
    const clock = vi.fn().mockReturnValueOnce(200).mockReturnValueOnce(300);
    const moved = moveBetween([row], [], row.id, "backlog", { date: null }, clock);

    expect(moved.extras).toEqual([]);
    expect(moved.backlog).toEqual([{ ...row, date: null, updatedAt: 200 }]);
    expect(moved.extras.some((item) => item.id === row.id && item.deleted)).toBe(false);

    const undone = moveBetween(moved.extras, moved.backlog, row.id, "extras", { date: "2026-12-14" }, clock);
    expect(undone.backlog).toEqual([]);
    expect(undone.extras).toEqual([{ ...row, date: "2026-12-14", updatedAt: 300 }]);
    expect(clock).toHaveBeenCalledTimes(2);
  });

  it("replaces records without altering incoming metadata", () => {
    const state = makeHarness([{ id: "old", updatedAt: 10, deleted: true }], vi.fn());
    const incoming = [
      { id: "active", updatedAt: 20, deleted: false },
      { id: "removed", updatedAt: 30, deleted: true },
    ];

    state.current.replace(incoming);

    expect(state.current.rawItems).toEqual(incoming);
    expect(state.current.items).toEqual([incoming[0]]);
  });

  it("updates 5,000 records without quadratic diffing", () => {
    const rows = Array.from({ length: 5_000 }, (_, index) => ({
      id: `row-${index}`,
      name: "Row " + index,
      updatedAt: 1,
      deleted: false,
    }));
    const state = makeHarness(rows, () => 2);
    const started = performance.now();

    state.current.set((items) => items.map((item) =>
      item.id === "row-2500" ? { ...item, name: "Changed" } : item,
    ));

    expect(performance.now() - started).toBeLessThan(1_000);
    expect(state.current.items).toHaveLength(5_000);
    expect(state.current.items[2_500]).toMatchObject({ name: "Changed", updatedAt: 2 });
  });
});
