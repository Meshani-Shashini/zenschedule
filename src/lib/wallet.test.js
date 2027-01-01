import { describe, expect, it } from "vitest";
import { calculateWalletState } from "./wallet";

describe("wallet accounting", () => {
  it("counts settled cash flows, pending obligations, and paid bill/card actions live", () => {
    const ledger = [
      { id: "income", title: "Salary", amount: 5000, flowType: "INCOME", paid: true },
      { id: "expense", title: "Groceries", amount: 1000, flowType: "EXPENSE", paid: true },
      { id: "bill", title: "Water bill", amount: 1000, flowType: "BILL", paid: false, due_epoch: 100 },
      { id: "card", title: "Citi Card", amount: 500, flowType: "CREDIT_PAYMENT", paid: false, due_epoch: 200 },
    ];

    const pending = calculateWalletState(ledger);
    expect(pending).toMatchObject({
      cashBalance: 4000,
      creditDue: 500,
      netWorth: 3500,
      bills: [{ id: "bill" }, { id: "card" }],
    });

    const billPaid = calculateWalletState(ledger.map((entry) => (
      entry.id === "bill" ? { ...entry, paid: true, is_paid: 1 } : entry
    )));
    expect(billPaid).toMatchObject({ cashBalance: 3000, creditDue: 500, netWorth: 2500 });
    expect(billPaid.bills.map((entry) => entry.id)).toEqual(["card"]);

    const cardPaid = calculateWalletState(ledger.map((entry) => (
      entry.id === "bill" || entry.id === "card" ? { ...entry, paid: true, is_paid: 1 } : entry
    )), 0, 500);
    expect(cardPaid).toMatchObject({ cashBalance: 2500, creditDue: 0, netWorth: 2500 });
    expect(cardPaid.recentTransactions.map((entry) => entry.id)).toEqual(["card", "bill", "expense", "income"]);
  });

  it("omits archived rows from balances and recent transactions", () => {
    expect(calculateWalletState([
      { id: "archived", title: "Deleted income", amount: 5000, flowType: "INCOME", paid: true, is_archived: 1 },
    ])).toMatchObject({
      cashBalance: 0,
      creditDue: 0,
      netWorth: 0,
      bills: [],
      recentTransactions: [],
    });
  });
});
