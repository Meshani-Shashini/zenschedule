import { useState } from "react";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { SegmentedControl } from "../components/SegmentedControl";
import { Bell, CalendarDays, CheckCircle2, CreditCard, Wallet } from "lucide-react";

const TYPES = [
  { value: "EXPENSE", label: "Expense" },
  { value: "INCOME", label: "Income" },
  { value: "CREDIT_PAYMENT", label: "Credit Card Payment" },
  { value: "BILL", label: "Bill" },
];

const daysUntil = (date, today) => Math.round((new Date(`${date}T00:00:00`) - new Date(`${today}T00:00:00`)) / 86400000);

export const WalletView = ({ data, actions }) => {
  const { baseCurrency, cashBalance, netWorth, creditDue, bills, today } = data;
  const { onAdd, onMarkPaid, onRemind } = actions;
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState("EXPENSE");
  const [dueDate, setDueDate] = useState("");
  const [remindEarly, setRemindEarly] = useState(true);
  const [error, setError] = useState("");

  const submit = async () => {
    const numericAmount = Number(amount);
    if (!title.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Enter a title and an amount greater than zero.");
      return;
    }
    if (type === "BILL" && !dueDate) {
      setError("Choose a due date for this bill.");
      return;
    }
    const saved = await onAdd({ title: title.trim(), amount: numericAmount, type, dueDate: type === "BILL" ? dueDate : "", remindDaysEarly: remindEarly ? 3 : 0 });
    if (saved) {
      setTitle("");
      setAmount("");
      setDueDate("");
      setError("");
    } else {
      setError("Payment could not be saved.");
    }
  };

  return (
    <div className="space-y-4 pb-4">
      <header className="flex items-center gap-3">
        <Wallet size={22} style={{ color: "var(--blue)" }} aria-hidden="true" />
        <div>
          <h2 className="text-xl font-bold">Wallet</h2>
          <p className="text-xs" style={{ color: "var(--t2)" }}>Payments and upcoming bills</p>
        </div>
      </header>
      <div className="grid grid-cols-3 gap-2">
        {[
          ["Cash Balance", cashBalance, "var(--blue)"],
          ["Net Worth", netWorth, "var(--em)"],
          ["Credit Due", creditDue, "var(--am)"],
        ].map(([label, amountValue, color]) => (
          <Card key={label} className="min-w-0 space-y-1 px-2">
            <p className="text-[10px] leading-tight" style={{ color: "var(--t2)" }}>{label}</p>
            <p className="truncate text-sm font-bold tabular-nums" style={{ color }}>{baseCurrency} {Number(amountValue || 0).toFixed(2)}</p>
          </Card>
        ))}
      </div>

      <Card className="space-y-3">
        <div className="flex items-center gap-2">
          <CreditCard size={18} style={{ color: "var(--blue)" }} aria-hidden="true" />
          <h3 className="text-sm font-semibold">New Payment Entry</h3>
        </div>
        <label className="block space-y-1 text-xs" style={{ color: "var(--t2)" }}>
          Amount
          <input type="text" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value.replace(/[^0-9.]/g, "").replace(/(\..*)\./g, "$1"))} placeholder="0.00" className="h-12 w-full rounded-xl border px-3 text-base outline-none" style={{ borderColor: "var(--line)", background: "var(--card)", color: "var(--t1)" }} />
        </label>
        <label className="block space-y-1 text-xs" style={{ color: "var(--t2)" }}>
          Title
          <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Electricity" className="h-11 w-full rounded-xl border px-3 text-sm outline-none" style={{ borderColor: "var(--line)", background: "var(--card)", color: "var(--t1)" }} />
        </label>
        <SegmentedControl options={TYPES} value={type} onChange={setType} height={44} wrap />
        {type === "BILL" && (
          <div className="space-y-2">
            <label className="block space-y-1 text-xs" style={{ color: "var(--t2)" }}>
              Due date
              <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className="h-11 w-full rounded-xl border px-3 text-sm" style={{ borderColor: "var(--line)", background: "var(--card)", color: "var(--t1)" }} />
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" checked={remindEarly} onChange={(event) => setRemindEarly(event.target.checked)} />
              Remind 3 days early
            </label>
          </div>
        )}
        {error && <p role="alert" className="text-xs" style={{ color: "var(--red)" }}>{error}</p>}
        <Button className="w-full min-h-11" onClick={submit}>Save entry</Button>
      </Card>

      <section className="space-y-2" aria-labelledby="upcoming-bills-heading">
        <h3 id="upcoming-bills-heading" className="text-sm font-semibold">Upcoming Bills</h3>
        {!bills.length && <Card><p className="text-sm" style={{ color: "var(--t2)" }}>No upcoming bills.</p></Card>}
        {bills.map((bill) => {
          const dueIn = daysUntil(bill.dueDate, today);
          const dueLabel = dueIn === 0 ? "Due Today" : dueIn === 1 ? "Due Tomorrow" : dueIn < 0 ? "Overdue" : `Due in ${dueIn} Days`;
          return (
            <Card key={bill.id} className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{bill.title}</p>
                  <p className="text-xs" style={{ color: "var(--t2)" }}>{baseCurrency} {Number(bill.amount).toFixed(2)} · {bill.dueDate}</p>
                </div>
                <Badge tone={dueIn <= 1 ? "warn" : "neutral"}>{dueLabel}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button size="sm" icon={CheckCircle2} onClick={() => onMarkPaid(bill)}>Mark Paid</Button>
                <Button size="sm" variant="secondary" icon={Bell} onClick={() => onRemind(bill)}>Remind Me</Button>
              </div>
            </Card>
          );
        })}
      </section>
    </div>
  );
};
