import { describe, expect, it } from "vitest";
import { migrate } from "./storage";
import { createTombstonedCollection } from "./tombstones";
import {
  createLinkedExpense,
  deleteShoppingItem,
  formatQty,
  isValidQty,
  isValidShoppingQty,
  ledgerTotals,
  migrateShoppingItems,
  migrateShoppingLedger,
  removeLinkedExpense,
  sortShoppingItems,
  parseShoppingInput,
} from "./shopping";

describe("shopping helpers", () => {
  it("formats quantities without trailing zeroes", () => {
    expect(formatQty(2, "kg")).toBe("2 kg");
    expect(formatQty(2.5, "L")).toBe("2.5 L");
    expect(formatQty(1.25, "pcs")).toBe("1.25 pcs");
    expect(formatQty(1000, "g")).toBe("1000 g");
  });

  it("parses quick-add quantities, categories, and low-stock labels", () => {
    expect(parseShoppingInput("Milk 2L low stock")).toEqual({
      name: "Milk",
      qty: 2,
      unit: "L",
      category: "Groceries",
      statusTag: "LOW_STOCK",
    });
    expect(parseShoppingInput("Water 500ml")).toMatchObject({ name: "Water", qty: 500, unit: "ml" });
    expect(parseShoppingInput("Cups 12pk household")).toMatchObject({
      name: "Cups",
      qty: 12,
      unit: "pack",
      category: "Household",
    });
    expect(parseShoppingInput("Rice 4 pcs")).toMatchObject({ name: "Rice", qty: 4, unit: "pcs" });
    expect(parseShoppingInput("Flour 1 kg produce")).toMatchObject({
      name: "Flour",
      qty: 1,
      unit: "kg",
      category: "Produce",
    });
    expect(parseShoppingInput("Eggs")).toMatchObject({ name: "Eggs", qty: 1, unit: "unit", statusTag: "IN_STOCK" });
    expect(parseShoppingInput("Soap low")).toMatchObject({ name: "Soap", statusTag: "LOW_STOCK" });
  });

  it.each([
    [0, false],
    [-1, false],
    [Number.NaN, false],
    [0.5, true],
    [1.25, true],
  ])("validates quantity %s", (qty, valid) => {
    expect(isValidQty(qty)).toBe(valid);
  });

  it.each([
    [0, false],
    [-1, false],
    [Number.NaN, false],
    [0.5, true],
    [1.25, true],
  ])("validates finance shopping quantity %s", (qty, valid) => {
    expect(isValidShoppingQty(qty)).toBe(valid);
  });

  it("keeps to-buy items in creation order and sorts bought items by done time", () => {
    const items = [
      { id: "first", done: false },
      { id: "old-bought", done: true, doneAt: 10 },
      { id: "second", done: false },
      { id: "new-bought", done: true, doneAt: 20 },
    ];

    expect(sortShoppingItems(items).map(({ id }) => id))
      .toEqual(["first", "second", "new-bought", "old-bought"]);
  });

  it("adds safe defaults to old grocery entries without changing tasks", () => {
    const migrated = migrate({ savedAt: 100, checks: [
      { id: "g1", text: "Milk", list: "Groceries", done: false },
      { id: "t1", text: "Task", list: "Tasks", done: false },
    ] }, { checks: [], savedAt: 0 });

    expect(migrated.checks[0]).toMatchObject({ qty: 1, unit: "pcs", done: false, doneAt: null });
    expect(migrated.checks[1]).toEqual({
      id: "t1",
      text: "Task",
      list: "Tasks",
      done: false,
      updatedAt: 100,
      deleted: false,
    });
  });

  it("preserves sync metadata through shopping item and ledger migrations", () => {
    const check = { id: "c1", list: "Groceries", updatedAt: 123, deleted: true };
    const ledgerRow = { id: "s1", kind: "shopping", updatedAt: 456, deleted: true };

    expect(migrateShoppingItems([check])[0]).toMatchObject({
      updatedAt: 123,
      deleted: true,
    });
    expect(migrateShoppingLedger([ledgerRow])[0]).toMatchObject({
      updatedAt: 456,
      deleted: true,
    });
  });

  it("preserves shopping tombstones and timestamps through the saved-state migration", () => {
    const check = { id: "c1", list: "Groceries", qty: 2, unit: "kg", updatedAt: 123, deleted: true };
    const ledgerRow = { id: "s1", kind: "shopping", qty: 3, unit: "pcs", updatedAt: 456, deleted: true };
    const restored = migrate({
      savedAt: 999,
      checks: [check],
      ledger: [ledgerRow],
    }, { checks: [], ledger: [] });

    expect(restored.checks[0]).toMatchObject({ updatedAt: 123, deleted: true });
    expect(restored.ledger[0]).toMatchObject({ updatedAt: 456, deleted: true });
  });

  it("migrates only shopping ledger rows and leaves existing money rows unchanged", () => {
    const oldExpense = { id: "L1", name: "Bus", amt: 50, inc: false, credit: false, date: "2026-12-07" };
    const migrated = migrate({ savedAt: 100, ledger: [
      oldExpense,
      { id: "S1", kind: "shopping", name: "Rice", date: "2026-12-07" },
    ] }, { ledger: [], savedAt: 0 });

    expect(migrated.ledger[0]).toEqual({ ...oldExpense, updatedAt: 100, deleted: false });
    expect(migrated.ledger[1]).toMatchObject({
      qty: 1,
      unit: "pcs",
      bought: false,
      boughtAt: null,
      amount: null,
    });
  });

  it("excludes shopping rows from money totals but includes a linked expense", () => {
    const rows = [
      { id: "S1", kind: "shopping", amount: 25, bought: false },
      { id: "S2", kind: "shopping", amount: 60, bought: true },
      { id: "E1", name: "Rice", amt: 25, inc: false, credit: false, sourceId: "S1" },
      { id: "C1", amt: 30, inc: false, credit: true },
      { id: "I1", amt: 100, inc: true, credit: false },
      { id: "deleted-expense", amt: 900, inc: false, credit: true, deleted: true },
      { id: "deleted-income", amt: 500, inc: true, deleted: true },
    ];

    expect(ledgerTotals(rows)).toEqual({ income: 100, expenses: 55, creditUsed: 30, net: 45 });
  });

  it("sorts ledger shopping rows by bought time while preserving to-buy order", () => {
    const rows = [
      { id: "first", bought: false },
      { id: "older", bought: true, boughtAt: 10 },
      { id: "second", bought: false },
      { id: "newer", bought: true, boughtAt: 20 },
    ];

    expect(sortShoppingItems(rows).map(({ id }) => id))
      .toEqual(["first", "second", "newer", "older"]);
  });

  it("stamps a shopping row when its bought state changes", () => {
    let rawItems = [{ id: "S1", kind: "shopping", bought: false, updatedAt: 10, deleted: false }];
    let collection;
    const setRawItems = (update) => {
      rawItems = typeof update === "function" ? update(rawItems) : update;
      collection = createTombstonedCollection(rawItems, setRawItems, () => 20);
    };
    collection = createTombstonedCollection(rawItems, setRawItems, () => 20);

    collection.set((rows) => rows.map((row) => row.id === "S1"
      ? { ...row, bought: true, boughtAt: 15 }
      : row));

    expect(collection.items[0]).toMatchObject({ bought: true, boughtAt: 15, updatedAt: 20, deleted: false });
  });

  it("creates and removes the expense linked to a bought shopping row with metadata", () => {
    const shopping = {
      id: "S1",
      kind: "shopping",
      name: "Rice",
      qty: 2,
      unit: "kg",
      bought: true,
      boughtAt: 100,
      amount: null,
      date: "2026-12-07",
    };
    const priced = createLinkedExpense([shopping], "S1", 25, "2026-12-07", "L1", () => 150);

    expect(priced).toHaveLength(2);
    expect(priced[0]).toMatchObject({ amount: 25, updatedAt: 150, deleted: false });
    expect(priced[1]).toMatchObject({ id: "L1", name: "Rice", amt: 25, sourceId: "S1", updatedAt: 150, deleted: false });
    expect(removeLinkedExpense(priced, "S1", () => 200)).toEqual([{
      ...shopping,
      bought: false,
      boughtAt: null,
      amount: null,
      updatedAt: 200,
      deleted: false,
    }]);
  });

  it("tombstones a deleted shopping item and linked expense, then reactivates both on undo", () => {
    let rawItems = [
      { id: "S1", kind: "shopping", name: "Rice", bought: true, updatedAt: 10, deleted: false },
      { id: "L1", name: "Rice", amt: 25, sourceId: "S1", updatedAt: 11, deleted: false },
      { id: "S2", kind: "shopping", name: "Eggs", updatedAt: 12, deleted: false },
    ];
    const originalRows = rawItems;
    const clockValues = [30, 40];
    const clock = () => clockValues.shift();
    let collection;
    const setRawItems = (update) => {
      rawItems = typeof update === "function" ? update(rawItems) : update;
      collection = createTombstonedCollection(rawItems, setRawItems, clock);
    };
    collection = createTombstonedCollection(rawItems, setRawItems, clock);
    const removed = collection.items.filter((row) => row.id === "S1" || row.sourceId === "S1");

    collection.set((rows) => deleteShoppingItem(rows, "S1"));
    expect(collection.items.map((row) => row.id)).toEqual(["S2"]);
    expect(collection.rawItems.filter((row) => row.id === "S1" || row.id === "L1"))
      .toEqual([
        { ...originalRows[0], updatedAt: 30, deleted: true },
        { ...originalRows[1], updatedAt: 30, deleted: true },
      ]);

    collection.set((rows) => [...rows, ...removed]);
    expect(collection.items.map((row) => row.id)).toEqual(["S2", "S1", "L1"]);
    expect(collection.items.filter((row) => row.id === "S1" || row.id === "L1")
      .every((row) => row.deleted === false && row.updatedAt === 40)).toBe(true);
  });

  it("tombstones removed linked expenses and stamps the shopping row when unlinking", () => {
    let rawItems = [
      { id: "S1", kind: "shopping", bought: true, boughtAt: 10, amount: 25, updatedAt: 10, deleted: false },
      { id: "L1", amt: 25, sourceId: "S1", updatedAt: 10, deleted: false },
    ];
    let collection;
    const setRawItems = (update) => {
      rawItems = typeof update === "function" ? update(rawItems) : update;
      collection = createTombstonedCollection(rawItems, setRawItems, () => 50);
    };
    collection = createTombstonedCollection(rawItems, setRawItems, () => 50);

    collection.set((rows) => removeLinkedExpense(rows, "S1", () => 40));

    expect(collection.items).toEqual([{
      ...rawItems[0],
      bought: false,
      boughtAt: null,
      amount: null,
      updatedAt: 50,
      deleted: false,
    }]);
    expect(collection.rawItems.find((row) => row.id === "L1")).toMatchObject({
      sourceId: "S1",
      updatedAt: 50,
      deleted: true,
    });
  });
});
