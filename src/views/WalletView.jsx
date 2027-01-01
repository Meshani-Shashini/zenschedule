import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bell,
  BellOff,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  PlusCircle,
  Receipt,
  Settings,
} from "lucide-react";
import { isoDateToEpoch } from "../lib/dates";

const TYPES = [
  { value: "EXPENSE", label: "Expense" },
  { value: "INCOME", label: "Income" },
  { value: "CREDIT_PAYMENT", label: "Credit Card Payment" },
  { value: "BILL", label: "Bill" },
];

const daysUntil = (date, today) => Math.round((new Date(`${date}T00:00:00`) - new Date(`${today}T00:00:00`)) / 86400000);
const toIsoDate = (epoch) => {
  if (!epoch) return "";
  const date = new Date(Number(epoch) * 1000);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const dateLabel = (iso, options = { month: "short", day: "numeric" }) => {
  if (!iso) return "";
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, options);
};
const timestampLabel = (timestamp) => {
  const date = new Date(Number(timestamp));
  return Number.isFinite(date.getTime())
    ? date.toLocaleDateString(undefined, { month: "short", day: "numeric" })
    : "";
};
const reminderDate = (date, days, today) => {
  const [year, month, day] = date.split("-").map(Number);
  const reminder = new Date(year, month - 1, day);
  reminder.setDate(reminder.getDate() - days);
  const iso = `${reminder.getFullYear()}-${String(reminder.getMonth() + 1).padStart(2, "0")}-${String(reminder.getDate()).padStart(2, "0")}`;
  return dateLabel(iso < today ? today : iso);
};

export const normalizeAmountInput = (value) => {
  const cleaned = String(value).replace(/[^\d.]/g, "");
  const firstDot = cleaned.indexOf(".");
  if (firstDot < 0) return cleaned;
  return cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, "").slice(0, 2);
};

export const WalletView = ({ data, actions }) => {
  const {
    baseCurrency,
    cashBalance,
    netWorth,
    creditDue,
    bills,
    recentTransactions = [],
    today,
    syncStatus = "Local only",
    theme = "dark",
    focusAmount = 0,
  } = data;
  const { onAdd, onMarkBillPaid, onUndoBillPaid, onToggleBillReminder, onDeleteLedgerEntry, onSettings } = actions;
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState("EXPENSE");
  const [dueDate, setDueDate] = useState("");
  const [remindEarly, setRemindEarly] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [amountFocused, setAmountFocused] = useState(false);
  const [error, setError] = useState("");
  const amountRef = useRef(null);
  const dateRef = useRef(null);
  const isSavingRef = useRef(false);
  const light = theme === "light";
  const colors = light
    ? { page: "#F8FAFC", card: "#FFFFFF", border: "#E2E8F0", text: "#0F172A", muted: "#64748B", tint: "#E0F2FE", active: "#0369A1" }
    : { page: theme === "oled" ? "#05070B" : "#0B0F17", card: "#121826", border: "#1F2937", text: "#F8FAFC", muted: "#94A3B8", tint: "rgba(59,130,246,0.2)", active: "#60A5FA" };
  const money = (value) => `${baseCurrency} ${Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const needsDueDate = type === "BILL" || type === "CREDIT_PAYMENT";
  const requiresDueDate = needsDueDate || remindEarly;
  const parsedAmount = Number.parseFloat(amount);
  const canSave = !isSaving && Number.isFinite(parsedAmount) && parsedAmount > 0 && title.trim().length > 0;
  const saveAction = {
    EXPENSE: { label: "Save Expense", color: "#EF4444", Icon: ArrowUpRight },
    INCOME: { label: "Add Income", color: "#10B981", Icon: PlusCircle },
    CREDIT_PAYMENT: { label: "Save Card Payment", color: "#2563EB", Icon: CreditCard },
    BILL: { label: "Save Bill", color: "#2563EB", Icon: Receipt },
  }[type];

  useEffect(() => {
    if (focusAmount) amountRef.current?.focus();
  }, [focusAmount]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const handleSave = async () => {
    const numericAmount = parsedAmount;
    const dueEpoch = dueDate ? isoDateToEpoch(dueDate) : null;
    if (isSavingRef.current) return;
    if (!title.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Enter a title and an amount greater than zero.");
      return;
    }
    if (requiresDueDate && !dueEpoch) {
      setError("Choose a valid due date for this entry.");
      return;
    }
    if (dueDate && !dueEpoch) {
      setError("Choose a valid due date for this entry.");
      return;
    }
    if (typeof onAdd !== "function") {
      setError("Payment saving is unavailable. Please reopen Finance and try again.");
      return;
    }
    isSavingRef.current = true;
    setIsSaving(true);
    try {
      const saved = await onAdd({
        title: title.trim(),
        amount: numericAmount,
        flow_type: type,
        due_epoch: dueEpoch,
        remind_days_early: dueEpoch && remindEarly ? 3 : 0,
        is_paid: type === "INCOME" || type === "EXPENSE" ? 1 : 0,
        is_archived: 0,
        updated_at: Date.now(),
      });
      if (!saved) {
        setError("Payment could not be saved.");
        return;
      }
      setTitle("");
      setAmount("");
      setDueDate("");
      setType("EXPENSE");
      setRemindEarly(false);
      setError("");
    } catch (saveError) {
      setError(saveError instanceof Error ? `Payment could not be saved: ${saveError.message}` : "Payment could not be saved.");
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  const openDatePicker = () => {
    try {
      if (typeof dateRef.current?.showPicker === "function") dateRef.current.showPicker();
      else dateRef.current?.click();
    } catch {
      dateRef.current?.click();
    }
  };

  const updateDueDate = (value) => {
    setDueDate(value);
    setError("");
  };

  const surfaceStyle = { background: colors.card, border: `1px solid ${colors.border}` };
  const compactButtonStyle = {
    height: 28,
    borderRadius: 8,
    padding: "0 10px",
    border: `1px solid ${colors.border}`,
    background: colors.card,
    color: colors.text,
    fontSize: 11.5,
    fontWeight: 600,
    whiteSpace: "nowrap",
  };
  const recentlyPaidBills = recentTransactions.filter((transaction) => {
    if (!["BILL", "CREDIT_PAYMENT"].includes(transaction.flowType)) return false;
    if (!(transaction.paid === true || Number(transaction.is_paid) === 1)) return false;
    const paidAt = Number(transaction.paid_at || transaction.updated_at || 0);
    return paidAt > 0 && now - paidAt <= 7 * 24 * 60 * 60 * 1000;
  });
  const paidBarStyle = {
    border: `1px solid ${colors.border}`,
    borderLeft: "3px solid #10B981",
    background: light ? "#ECFDF5" : "rgba(16, 185, 129, 0.08)",
    opacity: 0.9,
  };

  return (
    <div className="min-h-full pb-5" style={{ background: colors.page, color: colors.text, marginInline: "-16px", paddingBottom: 110 }}>
      <header className="flex items-center justify-between gap-3 px-4 pb-3 pt-1">
        <div className="min-w-0">
          <h2 className="text-xl font-bold">ZenWallet</h2>
          <p className="truncate text-xs" style={{ color: colors.muted }}>Personal Finance · {syncStatus}</p>
        </div>
        <button
          type="button"
          aria-label="Finance settings"
          onClick={onSettings}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
          style={{ background: colors.card, color: colors.muted, border: `1px solid ${colors.border}` }}
        >
          <Settings size={19} />
        </button>
      </header>

      <section
        aria-label="Finance summary"
        className="grid grid-cols-3 gap-2 border-y px-4 py-3"
        style={{ borderColor: colors.border }}
      >
        {[
          ["Cash Balance", cashBalance, "#2563EB"],
          ["Net Worth", netWorth, "#0D9488"],
          ["Credit Due", creditDue, "#F59E0B"],
        ].map(([label, value, accent]) => (
          <div key={label} className="min-w-0">
            <p className="text-[11.5px]" style={{ color: colors.muted }}>{label}</p>
            <p className="truncate text-base font-bold tabular-nums" style={{ color: accent }}>{money(value)}</p>
          </div>
        ))}
      </section>

      <h3 className="mb-2 mt-3.5 px-[10px] text-[15px] font-bold">New Payment Entry</h3>
      <section className="mx-[10px] rounded-[14px] p-3" style={surfaceStyle}>
        <label className="block text-xs" style={{ color: colors.muted }} htmlFor="wallet-amount">Amount</label>
        <div className="mt-1 flex items-center gap-2">
          <span className="text-lg font-semibold" style={{ color: colors.muted }}>{baseCurrency}</span>
          <input
            ref={amountRef}
            id="wallet-amount"
            type="text"
            inputMode="decimal"
            value={amount}
            onFocus={() => setAmountFocused(true)}
            onBlur={() => setAmountFocused(false)}
            onChange={(event) => {
              setAmount(normalizeAmountInput(event.target.value));
              setError("");
            }}
            placeholder="0.00"
            className="h-11 min-w-0 flex-1 bg-transparent text-[28px] font-bold tabular-nums outline-none"
            style={{ color: colors.text, borderBottom: `2px solid ${amountFocused ? light ? "#0F766E" : "#2563EB" : colors.border}` }}
          />
        </div>
        <p className="mt-1 text-[11.5px]" style={{ color: colors.muted }}>Decimal numeric input · {baseCurrency}</p>
        {amountFocused && (
          <div role="toolbar" aria-label="Amount input controls" className="mt-1 flex justify-end gap-2">
            <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => { setAmount(""); amountRef.current?.blur(); }} className="min-h-8 rounded-lg px-3 text-xs" style={{ color: colors.muted }}>Cancel</button>
            <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => amountRef.current?.blur()} className="min-h-8 rounded-lg px-3 text-xs font-semibold" style={{ color: colors.active }}>Done</button>
          </div>
        )}

        <label className="mt-2 block text-xs" style={{ color: colors.muted }} htmlFor="wallet-title">Payment Name / Title</label>
        <input
          id="wallet-title"
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            setError("");
          }}
          placeholder="e.g. Citi Credit Card Payment"
          className="h-10 w-full border-b bg-transparent text-sm outline-none"
          style={{ borderColor: colors.border, color: colors.text }}
        />

        <p className="mb-1.5 mt-3 text-xs" style={{ color: colors.muted }}>Type</p>
        <div
          className="flex w-full flex-nowrap items-center justify-between gap-2"
          role="group"
          aria-label="Payment type"
          style={{ display: "flex", width: "100%", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "nowrap" }}
        >
          {TYPES.map((option) => {
            const active = option.value === type;
            return (
              <button
                type="button"
                key={option.value}
                aria-pressed={active}
                onClick={() => setType(option.value)}
                className="min-h-[30px] min-w-0 rounded-[7px] text-[11.5px] font-medium leading-none whitespace-nowrap"
                style={{
                  height: 30,
                  minHeight: 30,
                  flex: "1 1 auto",
                  padding: "0 10px",
                  background: active ? colors.tint : colors.page,
                  color: active ? colors.active : colors.muted,
                  border: `1px solid ${active ? colors.active : colors.border}`,
                  whiteSpace: "nowrap",
                  lineHeight: 1,
                }}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <div
          className="my-3 grid grid-cols-2 gap-3"
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, margin: "12px 0" }}
        >
          <div className="min-w-0">
            <p className="mb-1.5 text-left text-xs" style={{ color: colors.muted }}>Date</p>
            <input ref={dateRef} type="date" value={dueDate} onChange={(event) => updateDueDate(event.target.value)} aria-label="Due date" className="absolute h-px w-px opacity-0" />
            <button
              type="button"
              onClick={openDatePicker}
              aria-label="Choose due date"
              className="inline-flex h-[34px] min-h-[34px] items-center gap-2 rounded-lg px-3 text-[12.5px]"
              style={{ height: 34, minHeight: 34, padding: "0 12px", borderRadius: 8, border: `1px solid ${colors.border}`, background: colors.page, color: colors.text }}
            >
              <CalendarDays size={14} aria-hidden="true" style={{ color: colors.muted }} />
              {dueDate ? dateLabel(dueDate, { month: "short", day: "2-digit" }) : "Select date"}
            </button>
          </div>
          <div className="min-w-0">
            <p className="mb-1.5 text-left text-xs" style={{ color: colors.muted }}>Reminder</p>
            <button
              type="button"
              aria-label={`Reminder ${remindEarly ? "On" : "Off"}`}
              aria-pressed={remindEarly}
              onClick={() => setRemindEarly((enabled) => !enabled)}
              className="inline-flex h-[34px] min-h-[34px] items-center gap-[7px] rounded-lg px-3 text-[12.5px] font-medium"
              style={{
                height: 34,
                minHeight: 34,
                padding: "0 12px",
                borderRadius: 8,
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                fontSize: 12.5,
                fontWeight: 500,
                border: `1px solid ${remindEarly ? colors.active : colors.border}`,
                background: remindEarly ? colors.tint : colors.page,
                color: remindEarly ? colors.active : colors.muted,
              }}
            >
              {remindEarly ? <Bell size={14} aria-hidden="true" /> : <BellOff size={14} aria-hidden="true" />}
              {remindEarly ? "On" : "Off"}
            </button>
          </div>
        </div>

        {error && <p role="alert" className="mt-2 text-xs" style={{ color: "#EF4444" }}>{error}</p>}
        <button
          type="button"
          disabled={!canSave}
          onClick={handleSave}
          className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-[0.45]"
          style={{ background: saveAction.color, opacity: canSave ? 1 : 0.45, cursor: canSave ? "pointer" : "not-allowed", pointerEvents: canSave ? "auto" : "none" }}
        >
          <saveAction.Icon size={16} aria-hidden="true" />
          {saveAction.label}
        </button>
      </section>

      <section className="mt-4" aria-labelledby="upcoming-bills-heading">
        <h3 id="upcoming-bills-heading" className="mb-2 px-[10px] text-[15px] font-bold">Upcoming Bills &amp; Reminders</h3>
        {!bills.length && (
          <p className="mx-[10px] rounded-xl px-3 py-3 text-sm" style={{ ...surfaceStyle, color: colors.muted }}>No upcoming bills or reminders.</p>
        )}
        {bills.map((bill) => {
          const billDate = bill.dueDate || toIsoDate(bill.due_epoch);
          const dueIn = daysUntil(billDate, today);
          const dueLabel = dueIn === 0 ? "Due Today" : dueIn === 1 ? "Due Tomorrow" : dueIn < 0 ? "Overdue" : `Due in ${dueIn} Days`;
          const reminderDays = Number(bill.remindDaysEarly ?? bill.remind_days_early) || 0;
          const reminderOn = reminderDays > 0;
          const reminderStyle = {
            background: light ? "#FEF3C7" : "rgba(245,158,11,0.18)",
            color: light ? "#B45309" : "#FBBF24",
          };
          return (
            <article key={bill.id} className="mx-[10px] mb-2.5 rounded-[14px] p-3" style={surfaceStyle}>
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 flex-1 text-sm font-semibold">
                  {bill.title || bill.name}
                  <span className="ml-1 text-xs font-normal" style={{ color: colors.muted }}>· Due {dateLabel(billDate)}</span>
                </p>
                <p className="shrink-0 text-sm font-bold tabular-nums">{money(bill.amount ?? bill.amt)}</p>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {reminderOn && (
                    <span className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px]" style={{ background: colors.page, color: colors.muted }}>
                      <Bell size={11} /> Reminder Set: {reminderDate(billDate, reminderDays, today)}
                    </span>
                  )}
                  <span className="rounded-full px-2 py-1 text-[11px] font-semibold" style={reminderStyle}>{dueLabel}</span>
                </div>
                <div className="ml-auto flex gap-1.5">
                  <button type="button" onClick={() => onMarkBillPaid(bill.id)} style={compactButtonStyle}>Mark Paid</button>
                  <button
                    type="button"
                    onClick={() => onToggleBillReminder(bill)}
                    style={reminderOn
                      ? { ...compactButtonStyle, border: `1px solid ${colors.active}`, background: colors.tint, color: colors.active }
                      : compactButtonStyle}
                  >
                    {reminderOn ? "Reminder On" : "Remind Me"}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
        <div aria-label="Recently paid bills">
          {recentlyPaidBills.map((bill) => {
            const title = bill.title || bill.name;
            const paidAt = bill.paid_at || bill.updated_at;
            return (
              <article
                key={`paid-${bill.id}`}
                className="mx-[10px] mb-2 flex min-h-9 items-center justify-between gap-2 rounded-[10px] px-3 py-2"
                style={paidBarStyle}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <CheckCircle2 size={15} aria-hidden="true" style={{ color: "#10B981", flexShrink: 0 }} />
                  <p className="min-w-0 truncate text-xs" style={{ color: colors.muted }}>
                    <span className="line-through">{title}</span>
                    <span className="ml-1">· Paid {timestampLabel(paidAt)}</span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="text-xs font-semibold tabular-nums" style={{ color: "#10B981" }}>
                    {money(bill.amount ?? bill.amt)}
                  </span>
                  <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ color: "#047857", background: light ? "#D1FAE5" : "rgba(16,185,129,0.18)" }}>
                    Paid
                  </span>
                  {typeof onUndoBillPaid === "function" && (
                    <button
                      type="button"
                      onClick={() => onUndoBillPaid(bill.id)}
                      className="rounded px-1.5 py-1 text-[11px] font-medium"
                      style={{ color: light ? "#047857" : "#6EE7B7" }}
                    >
                      Undo
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="mt-4" aria-labelledby="recent-transactions-heading">
        <h3 id="recent-transactions-heading" className="mb-2 px-[10px] text-[15px] font-bold">Recent Transactions</h3>
        {!recentTransactions.length && (
          <p className="mx-[10px] rounded-xl px-3 py-3 text-sm" style={{ ...surfaceStyle, color: colors.muted }}>No recent transactions.</p>
        )}
        {recentTransactions.map((transaction) => {
          const income = transaction.flowType === "INCOME";
          const paidBill = ["BILL", "CREDIT_PAYMENT"].includes(transaction.flowType)
            && (transaction.paid === true || Number(transaction.is_paid) === 1);
          const paidAt = transaction.paid_at || transaction.updated_at;
          return (
            <article key={transaction.id} className="mx-[10px] mb-2 rounded-xl p-3" style={surfaceStyle}>
              <div className="flex items-center justify-between gap-3">
                <p className="min-w-0 flex-1 truncate text-sm font-semibold">{transaction.title || transaction.name}</p>
                <p className="shrink-0 text-sm font-bold tabular-nums" style={{ color: income ? "#10B981" : "#EF4444" }}>
                  {income ? "+" : "-"}{money(transaction.amount ?? transaction.amt)}
                </p>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px]" style={{ color: colors.muted }}>
                  {transaction.flowType === "CREDIT_PAYMENT" ? "Card payment" : transaction.flowType}
                </span>
                {paidBill && (
                  <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ color: "#047857", background: light ? "#D1FAE5" : "rgba(16,185,129,0.18)" }}>
                    ✓ Paid · {timestampLabel(paidAt)}
                  </span>
                )}
                {onDeleteLedgerEntry && (
                  <button
                    type="button"
                    onClick={() => onDeleteLedgerEntry(transaction.id)}
                    style={compactButtonStyle}
                  >
                    Delete
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
};
