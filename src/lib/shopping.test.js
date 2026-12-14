import { describe, expect, it } from "vitest";
import { migrate } from "./storage";
import {
  createLinkedExpense,
  formatQty,
  isValidQty,
  isValidShoppingQty,
  ledgerTotals,
  migrateShoppingItems,
  migrateShoppingLedger,
  removeLinkedExpense,
  sortShoppingItems,
} from "./shopping";

describe("shopping helpers", () => {
  it("formats quantities without trailing zeroes", () => {
    expect(formatQty(2, "kg")).toBe("2 kg");
    expect(formatQty(2.5, "L")).toBe("2.5 L");
    expect(formatQty(1.25, "pcs")).toBe("1.25 pcs");
    expect(formatQty(1000, "g")).toBe("1000 g");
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

  it("creates and removes the expense linked to a bought shopping row", () => {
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
    const priced = createLinkedExpense([shopping], "S1", 25, "2026-12-07", "L1");

    expect(priced).toHaveLength(2);
    expect(priced[0].amount).toBe(25);
    expect(priced[1]).toMatchObject({ id: "L1", name: "Rice", amt: 25, sourceId: "S1" });
    expect(removeLinkedExpense(priced, "S1")).toEqual([{ ...shopping, bought: false, boughtAt: null, amount: null }]);
  });
});
