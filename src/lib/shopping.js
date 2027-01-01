export const SHOPPING_UNITS = ["pcs", "kg", "g", "L", "ml"];

export const parseShoppingInput = (input) => {
  const source = String(input || "").trim();
  const lowStock = /\blow(?:\s+stock)?\b/i.test(source);
  const categoryMatch = source.match(/\b(produce|household|groceries)\b/i);
  const category = categoryMatch
    ? categoryMatch[1].toLowerCase() === "produce"
      ? "Produce"
      : categoryMatch[1].toLowerCase() === "household"
        ? "Household"
        : "Groceries"
    : "Groceries";
  const quantityMatch = source.match(/(?:^|\s)(\d+(?:\.\d+)?)\s*(kg|g|l|ml|pk|packs?|pcs?|units?)\b/i);
  const unitMap = {
    pc: "pcs",
    pcs: "pcs",
    unit: "unit",
    units: "unit",
    pk: "pack",
    pack: "pack",
    packs: "pack",
    kg: "kg",
    g: "g",
    l: "L",
    ml: "ml",
  };
  const name = source
    .replace(/\blow(?:\s+stock)?\b/i, "")
    .replace(/\b(produce|household|groceries)\b/i, "")
    .replace(quantityMatch?.[0].trim() || /$^/, "")
    .replace(/\s+/g, " ")
    .trim();
  return {
    name,
    qty: quantityMatch ? Number(quantityMatch[1]) : 1,
    unit: quantityMatch ? unitMap[quantityMatch[2].toLowerCase()] : "unit",
    category,
    statusTag: lowStock ? "LOW_STOCK" : "IN_STOCK",
  };
};

export const isValidQty = (qty) => {
  const value = Number(qty);
  return Number.isFinite(value) && value >= 0.01;
};

export const isValidShoppingQty = (qty) => {
  const value = Number(qty);
  return Number.isFinite(value) && value > 0;
};

export const formatQty = (qty, unit) => {
  const value = Number(qty);
  const formatted = Number.isFinite(value) ? String(value).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "") : "1";
  return `${formatted} ${SHOPPING_UNITS.includes(unit) ? unit : "pcs"}`;
};

export const sortShoppingItems = (items) =>
  items
    .filter((item) => item && item.deleted !== true)
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const aBought = typeof a.item.bought === "boolean" ? a.item.bought : !!a.item.done;
      const bBought = typeof b.item.bought === "boolean" ? b.item.bought : !!b.item.done;
      if (aBought !== bBought) return aBought ? 1 : -1;
      if (aBought) {
        const aTime = a.item.boughtAt ?? a.item.doneAt ?? 0;
        const bTime = b.item.boughtAt ?? b.item.doneAt ?? 0;
        return bTime - aTime || a.index - b.index;
      }
      return a.index - b.index;
    })
    .map(({ item }) => item);

export const ledgerTotals = (rows) => {
  const financialRows = rows.filter((row) => row && typeof row === "object" && row.deleted !== true && row.kind !== "shopping");
  const amountOf = (row) => {
    const amount = Number(row.amount ?? row.amt);
    return Number.isFinite(amount) ? amount : 0;
  };
  const income = financialRows.filter((row) => row.inc).reduce((total, row) => total + amountOf(row), 0);
  const expenses = financialRows.filter((row) => !row.inc).reduce((total, row) => total + amountOf(row), 0);
  const creditUsed = financialRows
    .filter((row) => !row.inc && row.credit)
    .reduce((total, row) => total + amountOf(row), 0);
  return { income, expenses, creditUsed, net: income - expenses };
};

export const createLinkedExpense = (rows, shoppingId, amount, date, expenseId, clock = Date.now) => {
  const price = Number(amount);
  const shoppingItem = rows.find((row) => row.id === shoppingId && row.kind === "shopping" && row.deleted !== true);
  if (!shoppingItem || !Number.isFinite(price) || price <= 0) return rows;
  if (rows.some((row) => row.deleted !== true && row.sourceId === shoppingId)) return rows;
  const updatedAt = clock();

  return [
    ...rows.map((row) => row.id === shoppingId ? { ...row, amount: price, updatedAt, deleted: false } : row),
    {
      id: expenseId,
      name: shoppingItem.name,
      amt: price,
      inc: false,
      credit: false,
      date,
      sourceId: shoppingId,
      updatedAt,
      deleted: false,
    },
  ];
};

export const removeLinkedExpense = (rows, shoppingId, clock = Date.now) => {
  const hasShoppingItem = rows.some((row) => row.id === shoppingId);
  const hasLinkedExpense = rows.some((row) => row.sourceId === shoppingId);
  if (!hasShoppingItem && !hasLinkedExpense) return rows;
  const updatedAt = clock();
  return rows
    .filter((row) => row.sourceId !== shoppingId)
    .map((row) => row.id === shoppingId
      ? { ...row, bought: false, boughtAt: null, amount: null, updatedAt, deleted: false }
      : row);
};

export const deleteShoppingItem = (rows, shoppingId) =>
  rows.filter((row) => row.id !== shoppingId && row.sourceId !== shoppingId);

export const migrateShoppingItems = (items) => items.map((item) => {
  if (!item || typeof item !== "object" || Array.isArray(item) || item.list !== "Groceries") return item;
  return {
    ...item,
    qty: isValidQty(item.qty) ? Number(item.qty) : 1,
    unit: SHOPPING_UNITS.includes(item.unit) ? item.unit : "pcs",
    done: typeof item.done === "boolean" ? item.done : false,
    doneAt: Number.isFinite(item.doneAt) ? item.doneAt : null,
  };
});

export const migrateShoppingLedger = (rows) => rows.map((row) => {
  if (!row || typeof row !== "object" || Array.isArray(row) || row.kind !== "shopping") return row;
  return {
    ...row,
    qty: isValidShoppingQty(row.qty) ? Number(row.qty) : 1,
    unit: SHOPPING_UNITS.includes(row.unit) ? row.unit : "pcs",
    bought: typeof row.bought === "boolean" ? row.bought : false,
    boughtAt: Number.isFinite(row.boughtAt) ? row.boughtAt : null,
    amount: Number.isFinite(row.amount) && row.amount > 0 ? row.amount : null,
  };
});
