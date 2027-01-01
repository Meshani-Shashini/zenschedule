/** @vitest-environment jsdom */

import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeAmountInput, WalletView } from "./WalletView";
import { isoDateToEpoch } from "../lib/dates";
import { calculateWalletState } from "../lib/wallet";

const mount = ({ data = {}, actions = {} } = {}) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(createElement(WalletView, {
    data: {
      baseCurrency: "USD",
      cashBalance: 1250,
      netWorth: 950,
      creditDue: 300,
      bills: [],
      today: "2026-12-31",
      syncStatus: "Saved to Drive",
      theme: "light",
      ...data,
    },
    actions: {
      onAdd: async () => true,
      onMarkBillPaid: () => {},
      onToggleBillReminder: () => {},
      onDeleteLedgerEntry: () => {},
      onSettings: () => {},
      ...actions,
    },
  })));
  return {
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
};

const setValue = (input, value) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});

afterEach(() => {
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  document.body.innerHTML = "";
});

describe("WalletView", () => {
  it("renders themed ZenWallet summary and focuses the amount field when requested", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount({ data: { focusAmount: 1 } });
    const amount = screen.container.querySelector("#wallet-amount");
    const sheet = screen.container.firstElementChild;

    expect(screen.container.textContent).toContain("ZenWallet");
    expect(screen.container.textContent).toContain("Personal Finance · Saved to Drive");
    expect(screen.container.textContent).toContain("Cash Balance");
    expect(screen.container.textContent).toContain("Net Worth");
    expect(screen.container.textContent).toContain("Credit Due");
    expect(sheet.style.background).toBe("rgb(248, 250, 252)");
    expect(sheet.style.paddingBottom).toBe("110px");
    expect(document.activeElement).toBe(amount);
    screen.unmount();
  });

  it("formats pasted amounts to numeric values and saves the configured currency entry", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    expect(normalizeAmountInput("$1,2a3.4.567")).toBe("123.45");
    const onAdd = vi.fn(async () => true);
    const screen = mount({ actions: { onAdd } });
    setValue(screen.container.querySelector("#wallet-amount"), "125.50");
    setValue(screen.container.querySelector("#wallet-title"), "Internet bill");
    const bill = Array.from(screen.container.querySelectorAll('[role="group"][aria-label="Payment type"] button'))
      .find((button) => button.textContent === "Bill");
    act(() => bill.click());
    setValue(screen.container.querySelector('[aria-label="Due date"]'), "2027-01-05");
    act(() => screen.container.querySelector('[aria-label="Reminder Off"]').click());
    const save = Array.from(screen.container.querySelectorAll("button")).find((button) => button.textContent === "Save Bill");
    await act(async () => save.click());

    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({
      title: "Internet bill",
      amount: 125.5,
      flow_type: "BILL",
      due_epoch: isoDateToEpoch("2027-01-05"),
      remind_days_early: 3,
      is_paid: 0,
    }));
    expect(screen.container.querySelector("#wallet-amount").value).toBe("");
    screen.unmount();
  });

  it("shows sorted bill metadata and exposes paid and reminder actions", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onMarkBillPaid = vi.fn();
    const onToggleBillReminder = vi.fn();
    const screen = mount({
      data: {
        bills: [{
          id: "bill-1",
          title: "Internet",
          amount: 85,
          dueDate: "2027-01-02",
          remindDaysEarly: 3,
          flowType: "BILL",
        }],
      },
      actions: { onMarkBillPaid, onToggleBillReminder },
    });

    expect(screen.container.textContent).toContain("Upcoming Bills & Reminders");
    expect(screen.container.textContent).toContain("Reminder Set: Dec 31");
    const activeReminder = Array.from(screen.container.querySelectorAll("button"))
      .find((button) => button.textContent === "Reminder On");
    expect(activeReminder.style.borderColor).toBe("rgb(3, 105, 161)");
    const buttons = Array.from(screen.container.querySelectorAll("button"));
    act(() => buttons.find((button) => button.textContent === "Mark Paid").click());
    act(() => buttons.find((button) => button.textContent === "Reminder On").click());
    expect(onMarkBillPaid).toHaveBeenCalledWith("bill-1");
    expect(onToggleBillReminder).toHaveBeenCalledWith(expect.objectContaining({ id: "bill-1" }));
    screen.unmount();
  });

  it.each(["light", "dark"])("shows a recent paid bar with working Undo in the %s theme", (theme) => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const Harness = () => {
      const [ledger, setLedger] = useState([{
        id: "paid-water",
        title: "water bill",
        amount: 1000,
        flow_type: "BILL",
        is_paid: 0,
        updated_at: Date.now(),
      }]);
      const wallet = calculateWalletState(ledger);
      return createElement(WalletView, {
        data: {
          baseCurrency: "LKR",
          cashBalance: 2000 + wallet.cashBalance,
          netWorth: 2000 + wallet.netWorth,
          creditDue: wallet.creditDue,
          bills: wallet.bills,
          recentTransactions: wallet.recentTransactions,
          today: "2026-12-31",
          theme,
        },
        actions: {
          onAdd: async () => true,
          onMarkBillPaid: (id) => {
            const paidAt = Date.now();
            setLedger((rows) => rows.map((row) => row.id === id
              ? { ...row, is_paid: 1, paid: true, paid_at: paidAt, updated_at: paidAt }
              : row));
          },
          onUndoBillPaid: (id) => setLedger((rows) => rows.map((row) => row.id === id
            ? { ...row, is_paid: 0, paid: false, paid_at: null }
            : row)),
          onToggleBillReminder: () => {},
          onDeleteLedgerEntry: () => {},
          onSettings: () => {},
        },
      });
    };
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(createElement(Harness)));

    act(() => Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Mark Paid").click());
    const paidBar = container.querySelector('[aria-label="Recently paid bills"] article');
    expect(paidBar.textContent).toContain("water bill");
    expect(paidBar.textContent).toContain("Paid");
    expect(paidBar.textContent).toContain("LKR 1,000.00");
    expect(paidBar.style.borderLeft).toContain("3px");
    expect(paidBar.style.background).toBe(theme === "light"
      ? "rgb(236, 253, 245)"
      : "rgba(16, 185, 129, 0.08)");
    expect(container.textContent).toContain("✓ Paid ·");
    expect(container.querySelector('[aria-label="Finance summary"]').textContent).toContain("LKR 1,000.00");

    act(() => Array.from(paidBar.querySelectorAll("button")).find((button) => button.textContent === "Undo").click());
    expect(container.querySelector('[aria-label="Recently paid bills"] article')).toBeNull();
    expect(container.textContent).toContain("water bill");
    expect(container.querySelector('[aria-label="Finance summary"]').textContent).toContain("LKR 2,000.00");

    act(() => root.unmount());
    container.remove();
  });

  it("hides bills paid over seven days ago from the paid bar but keeps their recent transaction stamp", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const oldPaidAt = Date.now() - 8 * 24 * 60 * 60 * 1000;
    const screen = mount({
      data: {
        recentTransactions: [{
          id: "old-paid-bill",
          title: "Old water bill",
          amount: 75,
          flowType: "BILL",
          is_paid: 1,
          paid_at: oldPaidAt,
          updated_at: oldPaidAt,
        }],
      },
    });

    expect(screen.container.querySelector('[aria-label="Recently paid bills"] article')).toBeNull();
    expect(screen.container.textContent).toContain("Old water bill");
    expect(screen.container.textContent).toContain("✓ Paid ·");
    screen.unmount();
  });

  it("toggles a bill reminder pill and schedules or clears its notification", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const dueEpoch = isoDateToEpoch("2027-01-05");
    const Harness = () => {
      const [ledger, setLedger] = useState([{
        id: "bill-reminder",
        title: "Water",
        amount: 25,
        flow_type: "BILL",
        due_epoch: dueEpoch,
        remind_days_early: 0,
        is_paid: 0,
      }]);
      const [notifications, setNotifications] = useState([]);
      const wallet = calculateWalletState(ledger);
      const onToggleBillReminder = (bill) => {
        const nextDays = bill.remind_days_early ? 0 : 3;
        setLedger((rows) => rows.map((row) => row.id === bill.id
          ? { ...row, remind_days_early: nextDays, remindDaysEarly: nextDays }
          : row));
        if (nextDays) {
          setNotifications([{ sourceId: bill.id, title: `Bill due: ${bill.title}`, date: "2027-01-02", t: 540 }]);
        } else {
          setNotifications((rows) => rows.filter((row) => row.sourceId !== bill.id));
        }
      };
      return createElement("div", null,
        createElement(WalletView, {
          data: {
            baseCurrency: "LKR",
            cashBalance: wallet.cashBalance,
            netWorth: wallet.netWorth,
            creditDue: wallet.creditDue,
            bills: wallet.bills,
            recentTransactions: wallet.recentTransactions,
            today: "2026-12-31",
            theme: "light",
          },
          actions: {
            onAdd: async () => true,
            onMarkBillPaid: () => {},
            onToggleBillReminder,
            onDeleteLedgerEntry: () => {},
            onSettings: () => {},
          },
        }),
        createElement("output", { "aria-label": "Scheduled bill reminders" }, notifications.map((row) => `${row.date}@${row.t}`).join(", ")),
      );
    };
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(createElement(Harness)));
    const reminderButton = () => Array.from(container.querySelectorAll("button"))
      .find((button) => button.textContent === "Remind Me" || button.textContent === "Reminder On");

    expect(container.textContent).not.toContain("Reminder Set:");
    act(() => reminderButton().click());
    expect(container.textContent).toContain("Reminder Set: Jan 2");
    expect(reminderButton().textContent).toBe("Reminder On");
    expect(reminderButton().style.borderColor).toBe("rgb(3, 105, 161)");
    expect(container.querySelector('[aria-label="Scheduled bill reminders"]').textContent).toBe("2027-01-02@540");

    act(() => reminderButton().click());
    expect(container.textContent).not.toContain("Reminder Set:");
    expect(reminderButton().textContent).toBe("Remind Me");
    expect(container.querySelector('[aria-label="Scheduled bill reminders"]').textContent).toBe("");

    act(() => root.unmount());
    container.remove();
  });

  it("uses the OLED palette and renders unpaid credit payments in upcoming reminders", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount({
      data: {
        theme: "oled",
        bills: [{
          id: "credit-1",
          title: "Card payment",
          amount: 150,
          dueDate: "2027-01-03",
          remind_days_early: 0,
          flowType: "CREDIT_PAYMENT",
        }],
      },
    });

    expect(screen.container.firstElementChild.style.background).toBe("rgb(5, 7, 11)");
    expect(screen.container.textContent).toContain("Card payment");
    expect(screen.container.textContent).toContain("Due in 3 Days");
    expect(Array.from(screen.container.querySelectorAll("button")).some((button) => button.textContent === "Remind Me")).toBe(true);
    screen.unmount();
  });

  it("keeps the payment card wide, type buttons on one row, and Date/Reminder controls compact", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    window.innerWidth = 375;
    const screen = mount();
    const paymentCard = screen.container.querySelector("#wallet-amount").closest("section");
    const typeRow = screen.container.querySelector('[aria-label="Payment type"]');
    const dateButton = screen.container.querySelector('[aria-label="Choose due date"]');
    const reminder = screen.container.querySelector('[aria-label="Reminder Off"]');

    expect(screen.container.querySelector("h3").className).toContain("px-[10px]");
    expect(paymentCard.className).toContain("mx-[10px]");
    expect(paymentCard.className).toContain("p-3");
    expect(typeRow.style.flexWrap).toBe("nowrap");
    expect(typeRow.style.justifyContent).toBe("space-between");
    expect(typeRow.querySelectorAll("button")).toHaveLength(4);
    expect(typeRow.querySelectorAll("button")[0].style.height).toBe("30px");
    expect(typeRow.querySelectorAll("button")[2].style.whiteSpace).toBe("nowrap");
    expect(dateButton.textContent.trim()).toBe("Select date");
    expect(reminder.textContent.trim()).toBe("Off");
    expect(screen.container.textContent).not.toContain("Due Date & Reminder");
    expect(screen.container.textContent).not.toContain("Choose due date");

    setValue(screen.container.querySelector('[aria-label="Due date"]'), "2027-01-05");
    expect(screen.container.querySelector('[aria-label="Choose due date"]').textContent).toContain("Jan 05");
    screen.unmount();
  });

  it("clears date validation and saves a bill with its canonical ISO date and reminder", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onAdd = vi.fn(async () => true);
    const screen = mount({ data: { theme: "oled" }, actions: { onAdd } });
    setValue(screen.container.querySelector("#wallet-amount"), "1000");
    setValue(screen.container.querySelector("#wallet-title"), "city");
    const bill = Array.from(screen.container.querySelectorAll('[aria-label="Payment type"] button'))
      .find((button) => button.textContent === "Bill");
    act(() => bill.click());
    const save = Array.from(screen.container.querySelectorAll("button"))
      .find((button) => button.textContent === "Save Bill");
    await act(async () => save.click());
    expect(screen.container.querySelector('[role="alert"]').textContent).toContain("due date");

    setValue(screen.container.querySelector('[aria-label="Due date"]'), "2027-01-04");
    expect(screen.container.querySelector('[role="alert"]')).toBeNull();
    expect(screen.container.querySelector('[aria-label="Choose due date"]').textContent).toContain("Jan 04");
    act(() => screen.container.querySelector('[aria-label="Reminder Off"]').click());
    expect(screen.container.querySelector('[aria-label="Reminder On"]')).not.toBeNull();
    await act(async () => save.click());

    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({
      title: "city",
      amount: 1000,
      flow_type: "BILL",
      due_epoch: isoDateToEpoch("2027-01-04"),
      remind_days_early: 3,
      is_paid: 0,
    }));
    expect(screen.container.querySelector('[role="alert"]')).toBeNull();
    expect(screen.container.querySelector("#wallet-amount").value).toBe("");
    screen.unmount();
  });

  it("uses a type-specific enabled Save action and reports invalid values inline", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount();
    const saveButton = () => Array.from(screen.container.querySelectorAll("button"))
      .find((button) => /^(Save Expense|Add Income|Save Card Payment|Save Bill)$/.test(button.textContent.trim()));
    const save = saveButton();
    expect(save.textContent.trim()).toBe("Save Expense");
    expect(save.style.background).toBe("rgb(239, 68, 68)");
    expect(save.disabled).toBe(true);

    const types = [
      ["Income", "Add Income", "rgb(16, 185, 129)"],
      ["Credit Card Payment", "Save Card Payment", "rgb(37, 99, 235)"],
      ["Bill", "Save Bill", "rgb(37, 99, 235)"],
    ];
    for (const [type, label, color] of types) {
      const option = Array.from(screen.container.querySelectorAll('[aria-label="Payment type"] button'))
        .find((button) => button.textContent === type);
      act(() => option.click());
      expect(saveButton().textContent.trim()).toBe(label);
      expect(saveButton().style.background).toBe(color);
      expect(saveButton().disabled).toBe(true);
    }
    screen.unmount();
  });

  it("clears saved form fields and stays locked until both new details are present", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onAdd = vi.fn(async () => true);
    const screen = mount({ actions: { onAdd } });
    const saveButton = () => Array.from(screen.container.querySelectorAll("button"))
      .find((button) => button.textContent === "Save Expense");

    setValue(screen.container.querySelector("#wallet-amount"), "80");
    setValue(screen.container.querySelector("#wallet-title"), "Lunch");
    expect(saveButton().disabled).toBe(false);
    await act(async () => saveButton().click());

    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(screen.container.querySelector("#wallet-amount").value).toBe("");
    expect(screen.container.querySelector("#wallet-title").value).toBe("");
    expect(saveButton().disabled).toBe(true);
    setValue(screen.container.querySelector("#wallet-amount"), "90");
    expect(saveButton().disabled).toBe(true);
    setValue(screen.container.querySelector("#wallet-title"), "Dinner");
    expect(saveButton().disabled).toBe(false);
    screen.unmount();
  });

  it("saves all four payment types through the bound Save action", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onAdd = vi.fn(async () => true);
    const screen = mount({ data: { baseCurrency: "LKR" }, actions: { onAdd } });
    const chooseType = (name) => {
      const option = Array.from(screen.container.querySelectorAll('[aria-label="Payment type"] button'))
        .find((button) => button.textContent === name);
      act(() => option.click());
    };
    const save = async (label) => {
      const button = Array.from(screen.container.querySelectorAll("button"))
        .find((candidate) => candidate.textContent === label);
      await act(async () => button.click());
    };

    setValue(screen.container.querySelector("#wallet-amount"), "5000");
    setValue(screen.container.querySelector("#wallet-title"), "Salary");
    chooseType("Income");
    expect(screen.container.textContent).toContain("Add Income");
    await save("Add Income");

    setValue(screen.container.querySelector("#wallet-amount"), "1000");
    setValue(screen.container.querySelector("#wallet-title"), "Groceries");
    chooseType("Expense");
    expect(screen.container.textContent).toContain("Save Expense");
    await save("Save Expense");

    setValue(screen.container.querySelector("#wallet-amount"), "1000");
    setValue(screen.container.querySelector("#wallet-title"), "water bill");
    chooseType("Bill");
    setValue(screen.container.querySelector('[aria-label="Due date"]'), "2027-01-02");
    act(() => screen.container.querySelector('[aria-label="Reminder Off"]').click());
    expect(screen.container.textContent).toContain("Save Bill");
    await save("Save Bill");

    setValue(screen.container.querySelector("#wallet-amount"), "500");
    setValue(screen.container.querySelector("#wallet-title"), "Citi Card");
    chooseType("Credit Card Payment");
    setValue(screen.container.querySelector('[aria-label="Due date"]'), "2027-01-05");
    expect(screen.container.textContent).toContain("Save Card Payment");
    await save("Save Card Payment");

    expect(onAdd.mock.calls.map(([entry]) => [entry.flow_type, entry.amount, entry.due_epoch, entry.is_paid])).toEqual([
      ["INCOME", 5000, null, 1],
      ["EXPENSE", 1000, null, 1],
      ["BILL", 1000, isoDateToEpoch("2027-01-02"), 0],
      ["CREDIT_PAYMENT", 500, isoDateToEpoch("2027-01-05"), 0],
    ]);
    expect(screen.container.querySelector("#wallet-amount").value).toBe("");
    screen.unmount();
  });

  it("renders settled transactions with signed amounts and exposes delete for undo", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onDeleteLedgerEntry = vi.fn();
    const screen = mount({
      data: {
        baseCurrency: "LKR",
        recentTransactions: [{
          id: "salary",
          title: "Salary",
          amount: 5000,
          flowType: "INCOME",
        }],
      },
      actions: { onDeleteLedgerEntry },
    });

    expect(screen.container.textContent).toContain("Recent Transactions");
    expect(screen.container.textContent).toContain("+LKR 5,000.00");
    const deleteButton = Array.from(screen.container.querySelectorAll("button")).find((button) => button.textContent === "Delete");
    expect(deleteButton.type).toBe("button");
    act(() => deleteButton.click());
    expect(onDeleteLedgerEntry).toHaveBeenCalledWith("salary");
    screen.unmount();
  });

  it("renders live metrics and upcoming rows from the same ledger after each save and payment", async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    let generatedId = 0;
    const Harness = () => {
      const [ledger, setLedger] = useState([]);
      const [creditPaid, setCreditPaid] = useState(0);
      const wallet = calculateWalletState(ledger, 0, creditPaid);
      return createElement(WalletView, {
        data: {
          baseCurrency: "LKR",
          cashBalance: wallet.cashBalance,
          netWorth: wallet.netWorth,
          creditDue: wallet.creditDue,
          bills: wallet.bills,
          recentTransactions: wallet.recentTransactions,
          today: "2026-12-31",
          theme: "light",
        },
        actions: {
          onAdd: async (entry) => {
            setLedger((previous) => [{ id: `entry-${++generatedId}`, ...entry }, ...previous]);
            return true;
          },
          onMarkBillPaid: (id) => {
            const bill = ledger.find((entry) => entry.id === id);
            setLedger((previous) => previous.map((entry) => entry.id === id
              ? { ...entry, is_paid: 1, paid: true }
              : entry));
            if ((bill.flow_type || bill.flowType) === "CREDIT_PAYMENT") {
              setCreditPaid((previous) => previous + Number(bill.amount));
            }
          },
          onDeleteLedgerEntry: (id) => {
            setLedger((previous) => previous.filter((entry) => entry.id !== id));
          },
          onRemind: () => {},
          onSettings: () => {},
        },
      });
    };
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(createElement(Harness)));
    const setInput = (selector, value) => setValue(container.querySelector(selector), value);
    const chooseType = (name) => {
      const button = Array.from(container.querySelectorAll('[aria-label="Payment type"] button'))
        .find((candidate) => candidate.textContent === name);
      act(() => button.click());
    };
    const clickSave = async (label) => {
      const button = Array.from(container.querySelectorAll("button"))
        .find((candidate) => candidate.textContent === label);
      await act(async () => button.click());
    };
    const summary = () => container.querySelector('[aria-label="Finance summary"]').textContent;

    setInput("#wallet-amount", "5000");
    setInput("#wallet-title", "Salary");
    chooseType("Income");
    await clickSave("Add Income");
    expect(summary()).toContain("LKR 5,000.00");

    setInput("#wallet-amount", "1000");
    setInput("#wallet-title", "Groceries");
    chooseType("Expense");
    await clickSave("Save Expense");
    expect(summary()).toContain("LKR 4,000.00");

    setInput("#wallet-amount", "1000");
    setInput("#wallet-title", "water bill");
    chooseType("Bill");
    setInput('[aria-label="Due date"]', "2027-01-02");
    act(() => container.querySelector('[aria-label="Reminder Off"]').click());
    await clickSave("Save Bill");
    expect(container.textContent).toContain("water bill");
    act(() => Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Mark Paid").click());
    expect(summary()).toContain("LKR 3,000.00");

    setInput("#wallet-amount", "500");
    setInput("#wallet-title", "Citi Card");
    chooseType("Credit Card Payment");
    setInput('[aria-label="Due date"]', "2027-01-05");
    await clickSave("Save Card Payment");
    expect(summary()).toContain("LKR 500.00");
    expect(container.textContent).toContain("Citi Card");
    act(() => Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Mark Paid").click());
    expect(summary()).toContain("LKR 2,500.00");
    expect(summary()).toContain("LKR 0.00");
    const salaryDelete = Array.from(container.querySelectorAll("article"))
      .find((article) => article.textContent.includes("Salary"))
      ?.querySelector('button[type="button"]');
    act(() => salaryDelete.click());
    expect(container.textContent).not.toContain("Salary");
    expect(summary()).toContain("LKR -2,500.00");

    act(() => root.unmount());
    container.remove();
  });
});
