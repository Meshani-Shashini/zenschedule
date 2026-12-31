import { beforeEach, describe, expect, it, vi } from "vitest";

const { insertRow, query, updateRow } = vi.hoisted(() => ({
  insertRow: vi.fn(),
  query: vi.fn(),
  updateRow: vi.fn(),
}));

vi.mock("./db", () => ({
  createUuid: () => "inventory-id",
  insertRow,
  query,
  updateRow,
}));

import { adjustHouseholdInventory } from "./inventory";

beforeEach(() => vi.resetAllMocks());

describe("shopping inventory status", () => {
  it("moves LOW_STOCK to IN_STOCK when purchased and restores LOW_STOCK on undo", async () => {
    query.mockResolvedValueOnce([{ id: "milk", current_quantity: 0 }])
      .mockResolvedValueOnce([{ id: "milk", current_quantity: 2 }]);
    const milk = { name: "Milk", qty: 2, unit: "L", category: "Groceries" };

    await adjustHouseholdInventory(milk, 1);
    expect(updateRow).toHaveBeenNthCalledWith(1, "household_inventory", "id", "milk", expect.objectContaining({
      current_quantity: 2,
      status_tag: "IN_STOCK",
      is_purchased_today: 1,
    }));

    await adjustHouseholdInventory(milk, -1);
    expect(updateRow).toHaveBeenNthCalledWith(2, "household_inventory", "id", "milk", expect.objectContaining({
      current_quantity: 0,
      status_tag: "LOW_STOCK",
      is_purchased_today: 0,
    }));
  });

  it("creates an in-stock row on purchase but does not create one when undoing a missing row", async () => {
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

    await expect(adjustHouseholdInventory({ name: "Rice", qty: 1 }, 1)).resolves.toMatchObject({
      id: "inventory-id",
      item_name: "Rice",
      status_tag: "IN_STOCK",
    });
    expect(insertRow).toHaveBeenCalledWith("household_inventory", "id", expect.objectContaining({
      id: "inventory-id",
      item_name: "Rice",
      current_quantity: 1,
      status_tag: "IN_STOCK",
    }));

    await expect(adjustHouseholdInventory({ name: "Rice", qty: 1 }, -1)).resolves.toBeNull();
    expect(updateRow).not.toHaveBeenCalled();
  });
});
