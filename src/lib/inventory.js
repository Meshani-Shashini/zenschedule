import { createUuid, insertRow, query, updateRow } from "./db";

export const adjustHouseholdInventory = async (item, direction) => {
  if (!item || typeof item.name !== "string" || !item.name.trim() ||
      !Number.isFinite(direction) || direction === 0) {
    throw new TypeError("An inventory item and a non-zero quantity direction are required.");
  }
  const existing = (await query(
    "SELECT id, current_quantity FROM household_inventory WHERE item_name = ? COLLATE NOCASE LIMIT 1",
    [item.name],
  ))[0];
  if (!existing && direction < 0) return null;
  const quantity = Math.max(0, Number(existing?.current_quantity || 0) + direction * Number(item.qty || 1));
  const values = {
    current_quantity: quantity,
    pack_count: Math.max(1, Math.round(quantity)),
    unit: item.unit || "pcs",
    status_tag: quantity > 0 ? "IN_STOCK" : "LOW_STOCK",
    is_purchased_today: quantity > 0 ? 1 : 0,
    updated_at: Date.now(),
  };
  if (existing) {
    await updateRow("household_inventory", "id", existing.id, values);
    return { id: existing.id, ...values };
  }
  if (direction > 0) {
    const id = createUuid();
    await insertRow("household_inventory", "id", {
      id,
      item_name: item.name,
      category: item.category || "Groceries",
      reorder_threshold: 1,
      ...values,
    });
    return { id, item_name: item.name, ...values };
  }
  return null;
};
