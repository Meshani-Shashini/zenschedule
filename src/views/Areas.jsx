import { useState } from "react";
import { Bar } from "../components/Bar";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Chip } from "../components/Chip";
import { Empty } from "../components/Empty";
import { IconButton } from "../components/IconButton";
import { OverflowMenu } from "../components/OverflowMenu";
import { SegmentedControl } from "../components/SegmentedControl";
import { Delete } from "../components/icons";
import { ArrowDownLeft, ArrowUpRight, CreditCard } from "lucide-react";
import { taskStatus } from "../lib/taskStatus";

export const AreaControls = ({ data, actions }) => {
  const { C, areaTiles, compact, q, selArea, sortBy } = data;
  const { Eye, LayoutGrid, List, Search } = actions;
  const { setArea, setCompact, setQ, setSecs, setSortBy } = actions;

  return (
    <div className="space-y-2 pb-2">
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: C.t3 }}><Search size={16} /></span>
        <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search title or ID (e.g. PT001)" className="w-full rounded-xl pl-9 pr-3 py-2.5 text-sm outline-none border" style={{ background: C.card, borderColor: C.line, color: C.t1 }} />
      </div>
      {areaTiles.length > 0 && (
        <div className="flex gap-2 overflow-x-auto">
          <Chip on={!selArea} onClick={() => setArea(null)}>All {areaTiles.reduce((total, item) => total + item[1], 0)}</Chip>
          {areaTiles.map(([category, count]) => <Chip key={category} on={selArea === category} onClick={() => setArea(selArea === category ? null : category)}>{category} {count}</Chip>)}
        </div>
      )}
      <div className="flex gap-2 items-center">
        <select value={sortBy} onChange={(event) => setSortBy(event.target.value)} className="flex-1 min-w-0 rounded-xl px-3 py-2 text-xs outline-none" style={{ background: C.card, color: C.t1 }}>
          <option value="time">Sort: Time / schedule</option>
          <option value="priority">Sort: Priority (high to low)</option>
          <option value="category">Sort: Category</option>
        </select>
        <div className="flex rounded-xl overflow-hidden" style={{ background: C.card }}>
          {[[false, LayoutGrid], [true, List]].map(([isCompact, Icon]) => <button key={String(isCompact)} onClick={() => setCompact(isCompact)} className="px-3 py-2" style={{ background: compact === isCompact ? C.blue : "transparent", color: compact === isCompact ? "#fff" : C.t2 }} aria-label={isCompact ? "Compact view" : "Card view"}><Icon size={16} /></button>)}
        </div>
        <button onClick={() => setSecs(true)} className="rounded-xl px-3 py-2" style={{ background: C.card, color: C.blue }} aria-label="Show or hide sections"><Eye size={16} /></button>
      </div>
    </div>
  );
};

export const Areas = ({ data, actions }) => {
  const [creditPaymentOpen, setCreditPaymentOpen] = useState(false);
  const {
    C,
    CREDIT_LIMIT,
    areaList,
    areaTiles,
    baseCur,
    bPct,
    budget,
    budEdit,
    cPct,
    compact,
    credUsed,
    done,
    fRows,
    fm,
    isLocked,
    net,
    nowMin,
    off,
    priBadge,
    q,
    selArea,
    skipped,
    todayNow,
    totExp,
    totInc,
  } = data;
  const {
    CalendarClock,
    Check,
    Pencil,
    addTx,
    carryTaskToToday,
    completeTask,
    openDeleteChoice,
    openEd,
    payCredit,
    setArea,
    setBudget,
    setBudEdit,
    setCompact,
    setCpAmt,
    setLedger,
    setRcView,
    setSecs,
    setTxf,
    skipTask,
    toggleDone,
  } = actions;
  const { cpAmt, txf } = data;

  const renderTask = (task) => {
    const isDone = !!done[task.id];
    const dateLabel = !task.date ? "No date" : task.date === todayNow ? "Today" : task.date;
    const when = task.t != null ? dateLabel + " " + data.fmt(task.t) : dateLabel + " \u00b7 Unscheduled";
    const status = taskStatus(task, done, skipped, { today: todayNow, nowMin });
    const tick = (
      <IconButton
        icon={isDone ? Check : null}
        label={`${isDone ? "Mark not completed" : "Mark completed"}: ${task.title}`}
        aria-pressed={isDone}
        size={28}
        className="zs-task-checkbox shrink-0"
        onClick={() => toggleDone(task)}
      />
    );
    const priority = priBadge(task);
    const menuItems = [
      { label: "Edit", icon: Pencil, onClick: () => openEd(task, "edit") },
      { label: "Reschedule", icon: CalendarClock, onClick: () => openEd(task, "resched") },
      { label: "Carry over", onClick: () => carryTaskToToday(task) },
      { label: "Skip", onClick: () => skipTask(task) },
      { label: "Delete", icon: Delete, danger: true, onClick: () => openDeleteChoice(task) },
    ];

    return (
      <Card
        key={task.id}
        className="flex flex-col gap-2"
        style={{ padding: "var(--space-3)", borderRadius: "var(--radius-lg)" }}
      >
        <div className="flex items-center gap-2 min-w-0">
          {tick}
          <p
            className="flex-1 min-w-0"
            style={{
              color: isDone ? C.t3 : C.t1,
              textDecoration: isDone ? "line-through" : "none",
              fontSize: "var(--fs-md)",
              fontWeight: 600,
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {task.title}
          </p>
          <OverflowMenu label={`Actions for ${task.title}`} items={menuItems} />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 min-w-0" style={{ fontSize: "var(--fs-xs)" }}>
          <span className="font-mono shrink-0" style={{ color: C.blue }}>{task.id}</span>
          {priority}
          <span className="tabular-nums" style={{ color: C.t2 }}>{task.cat} {"\u00b7"} {when}</span>
          {isLocked(task.id) && <Badge tone="neutral">{"\ud83d\udd12"} Locked</Badge>}
          {status === "Overdue" && <Badge tone="danger">Overdue</Badge>}
          {status === "Skipped" && <Badge tone="neutral">Skipped</Badge>}
        </div>
        {task.notes && (
          <p className="truncate" style={{ color: C.t2, fontSize: "var(--fs-xs)" }}>{task.notes}</p>
        )}
        {!isDone && (
          <div className="flex items-center gap-1.5">
            <Button variant="primary" size="sm" onClick={() => completeTask(task)}>Complete</Button>
            <Button variant="secondary" size="sm" onClick={() => openEd(task, "resched")}>Reschedule</Button>
          </div>
        )}
      </Card>
    );
  };

  return (
    <div className="space-y-3">
      <div className={compact ? "space-y-1" : "space-y-2"}>
        <p className="text-xs" style={{ color: C.t2 }}>{selArea || "All areas"} {"\u00b7"} {areaList.length} item{areaList.length === 1 ? "" : "s"}</p>
        {areaList.length ? areaList.map(renderTask) : <Empty>{q ? "No tasks match your search." : "Nothing here yet."}</Empty>}
      </div>
      {!off.Finance && (
        <Card
          className="space-y-3"
          style={{ padding: "var(--space-3)", borderRadius: "var(--radius-lg)" }}
        >
          <section className="space-y-2">
            <p style={{ fontSize: "var(--fs-md)", fontWeight: 600 }}>
              Finance {"\u00b7"} {baseCur} {"\u00b7"} this month
            </p>
            <p
              className="tabular-nums"
              style={{ color: net >= 0 ? "var(--em)" : "var(--red)", fontSize: "var(--fs-xl)", fontWeight: 700 }}
            >
              {net < 0 ? "\u2212" : ""}{baseCur} {fm(Math.abs(net))}
            </p>
            <div className="flex flex-wrap gap-2">
              <Badge tone="success">
                <span className="inline-flex items-center gap-1">
                  <ArrowDownLeft size={14} strokeWidth={1.75} aria-hidden="true" />
                  Income {fm(totInc)}
                </span>
              </Badge>
              <Badge tone="danger">
                <span className="inline-flex items-center gap-1">
                  <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden="true" />
                  Expenses {fm(totExp)}
                </span>
              </Badge>
            </div>
          </section>

          <div aria-hidden="true" className="h-px" style={{ background: "var(--line)" }} />

          <section className="space-y-3">
            <div className="space-y-1.5">
              <div className="flex min-w-0 items-center justify-between gap-2">
                <span style={{ fontSize: "var(--fs-sm)", color: "var(--t2)" }}>Monthly budget</span>
                {budEdit ? (
                  <input
                    type="number"
                    autoFocus
                    value={budget}
                    onChange={(event) => setBudget(+event.target.value || 0)}
                    onBlur={() => setBudEdit(false)}
                    aria-label="Monthly budget limit"
                    className="w-28 rounded-lg px-2 py-1 text-right outline-none"
                    style={{ background: "var(--bg)", color: "var(--t1)" }}
                  />
                ) : (
                  <div className="flex min-w-0 items-center gap-1">
                    <span className="tabular-nums whitespace-nowrap" style={{ fontSize: "var(--fs-sm)" }}>
                      {fm(totExp)} / {fm(budget)}
                    </span>
                    <IconButton
                      icon={Pencil}
                      label="Edit monthly budget"
                      size={32}
                      iconSize={14}
                      onClick={() => setBudEdit(true)}
                    />
                  </div>
                )}
              </div>
              <Bar height={6} pct={bPct} color={bPct >= 100 ? "var(--red)" : bPct >= 80 ? "var(--am)" : "var(--blue)"} />
              {totExp > budget && <p className="text-xs" style={{ color: "var(--red)" }}>Over budget by {baseCur} {fm(totExp - budget)}</p>}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span style={{ fontSize: "var(--fs-sm)", color: "var(--t2)" }}>Credit used</span>
                <span className="tabular-nums whitespace-nowrap" style={{ fontSize: "var(--fs-sm)" }}>
                  {fm(credUsed)} / {fm(CREDIT_LIMIT)}
                </span>
              </div>
              <Bar height={6} pct={cPct} color={cPct >= 100 ? "var(--red)" : cPct >= 80 ? "var(--am)" : "var(--blue)"} />
              <Button
                variant="secondary"
                size="sm"
                icon={CreditCard}
                aria-expanded={creditPaymentOpen}
                onClick={() => setCreditPaymentOpen((open) => !open)}
              >
                Pay credit
              </Button>
              {creditPaymentOpen && (
                <div className="flex min-w-0 gap-2">
                  <input
                    type="number"
                    min="0"
                    inputMode="decimal"
                    value={cpAmt}
                    onChange={(event) => setCpAmt(event.target.value)}
                    placeholder="Pay off credit card"
                    className="min-w-0 flex-1 rounded-xl px-3 py-2 text-sm outline-none"
                    style={{ background: "var(--bg)", color: "var(--t1)" }}
                  />
                  <Button variant="primary" size="sm" onClick={payCredit}>Pay</Button>
                </div>
              )}
            </div>
          </section>

          <div aria-hidden="true" className="h-px" style={{ background: "var(--line)" }} />

          <section className="space-y-3">
            <p style={{ fontSize: "var(--fs-md)", fontWeight: 600 }}>Add entry</p>
            <SegmentedControl
              options={[
                { value: "expense", label: "Expense" },
                { value: "income", label: "Income" },
                { value: "credit", label: "Credit", icon: CreditCard },
              ]}
              value={txf.inc ? "income" : txf.credit ? "credit" : "expense"}
              onChange={(kind) => {
                if (kind === "income") setTxf({ ...txf, inc: true, credit: false });
                else setTxf({ ...txf, inc: false, credit: kind === "credit" });
              }}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={txf.name}
                maxLength={30}
                onChange={(event) => setTxf({ ...txf, name: event.target.value })}
                placeholder="Name (e.g. Groceries)"
                aria-label="Entry name"
                className="col-span-2 w-full min-w-0 rounded-xl px-3 py-2 text-sm outline-none"
                style={{ background: "var(--bg)", color: "var(--t1)" }}
              />
              <input
                type="number"
                min="0"
                inputMode="decimal"
                value={txf.amt}
                onChange={(event) => setTxf({ ...txf, amt: event.target.value })}
                placeholder="Amount"
                aria-label="Entry amount"
                className="w-full min-w-0 rounded-xl px-3 py-2 text-sm outline-none"
                style={{ background: "var(--bg)", color: "var(--t1)" }}
              />
              <Button variant="primary" size="md" className="w-full" onClick={addTx}>Add</Button>
            </div>

            {fRows.map((row) => (
              <div key={row.k} className="flex items-center justify-between gap-2 border-t pt-2 text-sm" style={{ borderColor: "var(--line)" }}>
                <span className="min-w-0 truncate">
                  {row.name}
                  {row.credit && (
                    <span className="ml-1.5 inline-flex items-center gap-1" style={{ color: "var(--am)", fontSize: "var(--fs-xs)" }}>
                      <CreditCard size={14} strokeWidth={1.75} aria-hidden="true" /> Credit
                    </span>
                  )}
                  {(row.receiptId || row.rcpt) && <button onClick={() => setRcView({ receiptId: row.receiptId, inlineFallback: row.rcpt })} className="ml-1.5" aria-label="View receipt">{"\ud83e\uddfe"}</button>}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="tabular-nums" style={{ color: row.inc ? "var(--em)" : "var(--red)" }}>{row.inc ? "+" : "\u2212"}{fm(row.amt)}</span>
                  {row.led && <button onClick={() => setLedger((ledger) => ledger.filter((item) => item.id !== row.k))} aria-label={"Remove " + row.name} className="px-1 text-xs" style={{ color: "var(--t3)" }}>{"\u2715"}</button>}
                </span>
              </div>
            ))}
          </section>
        </Card>
      )}
    </div>
  );
};
