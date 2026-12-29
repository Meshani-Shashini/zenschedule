import { useState } from "react";
import { Accordion } from "../components/Accordion";
import { Bar } from "../components/Bar";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Chip } from "../components/Chip";
import { Empty } from "../components/Empty";
import { IconButton } from "../components/IconButton";
import { ListRow } from "../components/ListRow";
import { OverflowMenu } from "../components/OverflowMenu";
import { SegmentedControl } from "../components/SegmentedControl";
import { Delete } from "../components/icons";
import { ArrowDownLeft, ArrowUpRight, CalendarDays, Check, Clock, CreditCard, ShoppingCart, X } from "lucide-react";
import { taskStatus } from "../lib/taskStatus";
import { CATEGORY_ACCENTS } from "../lib/categoryColors";
import { createLinkedExpense, deleteShoppingItem, formatQty, isValidShoppingQty, removeLinkedExpense, SHOPPING_UNITS, sortShoppingItems } from "../lib/shopping";
import { createDeviceScopedId } from "../lib/deviceIds";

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
          {[[false, LayoutGrid], [true, List]].map(([isCompact, Icon]) => <button key={String(isCompact)} onClick={() => setCompact(isCompact)} className="px-3 py-2" style={{ background: compact === isCompact ? C.blue : "transparent", color: compact === isCompact ? "#fff" : C.t2 }} aria-label={isCompact ? "Compact view" : "Card view"} aria-pressed={compact === isCompact}><Icon size={16} /></button>)}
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
    shoppingRows,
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
    startSnack,
  } = actions;
  const { cpAmt, txf } = data;
  const addEntryTone = txf.inc ? "success" : txf.credit ? "warn" : "danger";
  const [shoppingError, setShoppingError] = useState("");
  const [pendingPriceId, setPendingPriceId] = useState(null);
  const [shoppingPrice, setShoppingPrice] = useState("");
  const [shoppingPriceError, setShoppingPriceError] = useState("");
  const shoppingItems = sortShoppingItems(shoppingRows);
  const toBuy = shoppingItems.filter((item) => !item.bought);
  const bought = shoppingItems.filter((item) => item.bought);
  const pendingShoppingPrice = shoppingRows.find((item) => item.id === pendingPriceId);
  const budgetRemaining = Math.max(0, budget - totExp);
  const creditRemaining = Math.max(0, CREDIT_LIMIT - credUsed);

  const submitShopping = () => {
    if (!txf.name.trim()) {
      setShoppingError("Enter an item name.");
      return;
    }
    if (!isValidShoppingQty(txf.qty)) {
      setShoppingError("Enter a quantity greater than 0.");
      return;
    }
    if (addTx()) setShoppingError("");
  };

  const toggleShopping = (item) => {
    if (item.bought) {
      setLedger((rows) => removeLinkedExpense(rows, item.id));
      setPendingPriceId(null);
      setShoppingPrice("");
      setShoppingPriceError("");
      return;
    }
    const boughtAt = Date.now();
    setLedger((rows) => rows.map((row) => row.id === item.id ? { ...row, bought: true, boughtAt } : row));
    setPendingPriceId(item.id);
    setShoppingPrice("");
    setShoppingPriceError("");
    startSnack(`Marked ${item.name} bought`, () => {
      setLedger((rows) => removeLinkedExpense(rows, item.id));
      setPendingPriceId(null);
    });
  };

  const saveShoppingPrice = (item) => {
    const amount = Number(shoppingPrice);
    if (!Number.isFinite(amount) || amount <= 0) {
      setShoppingPriceError("Enter a price greater than 0, or skip.");
      return;
    }
    setLedger((rows) => createLinkedExpense(rows, item.id, amount, todayNow, createDeviceScopedId("L")));
    setPendingPriceId(null);
    setShoppingPrice("");
    setShoppingPriceError("");
  };

  const deleteShopping = (item) => {
    const removed = data.ledger.filter((row) => row.id === item.id || row.sourceId === item.id);
    setLedger((rows) => deleteShoppingItem(rows, item.id));
    setPendingPriceId(null);
    startSnack(`Deleted ${item.name}`, () => {
      setLedger((rows) => [...rows, ...removed.filter((removedRow) => !rows.some((row) => row.id === removedRow.id))]);
    });
  };

  const renderShoppingRow = (item) => (
    <div key={item.id}>
      <div className="relative">
        <ListRow
          onClick={() => toggleShopping(item)}
          ariaPressed={item.bought}
          className="zs-list-row--interactive"
          style={{ height: 48, minHeight: 48, paddingTop: 0, paddingBottom: 0, paddingRight: 48 }}
          leading={
            <span className="flex h-11 w-11 shrink-0 items-center justify-center" aria-hidden="true">
              <span
                className="flex h-6 w-6 items-center justify-center rounded-full"
                style={item.bought
                  ? { background: "var(--blue)", color: "var(--on-blue)" }
                  : { border: "2px solid var(--t3)" }}
              >
                {item.bought && <Check size={15} strokeWidth={2.5} />}
              </span>
            </span>
          }
          title={
            <span className="flex min-w-0 items-center gap-2" style={{ color: item.bought ? "var(--t2)" : "var(--t1)", fontSize: "var(--fs-md)", fontWeight: 600, textDecoration: item.bought ? "line-through" : "none" }}>
              <span className="min-w-0 flex-1 truncate">{item.name}</span>
              {item.bought && <Badge tone="neutral">Bought</Badge>}
            </span>
          }
          subtitle={<span style={{ fontSize: "var(--fs-xs)" }}>{formatQty(item.qty, item.unit)}</span>}
          right={<span aria-hidden="true" style={{ width: 28 }} />}
        />
        <IconButton
          icon={X}
          label={`Delete ${item.name}`}
          size={36}
          iconSize={20}
          className="absolute right-0 top-1/2 -translate-y-1/2"
          style={{ color: "var(--t3)" }}
          onClick={() => deleteShopping(item)}
        />
      </div>
    </div>
  );

  const renderTask = (task) => {
    const isDone = !!done[task.id];
    const taskIsLocked = isLocked(task.id);
    const dateLabel = !task.date ? "No date" : task.date === todayNow ? "Today" : task.date;
    const timeLabel = task.t != null ? data.fmt(task.t) : "Unscheduled";
    const shortDate = task.date && task.date !== todayNow ? task.date.slice(5) : "";
    const compactSchedule = [shortDate, task.t != null ? timeLabel : ""].filter(Boolean).join(" ") || dateLabel;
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
      ...(compact && !isDone && !taskIsLocked
        ? [{ label: "Complete", icon: Check, onClick: () => completeTask(task) }]
        : []),
      { label: "Edit", icon: Pencil, onClick: () => openEd(task, "edit") },
      { label: "Reschedule", icon: CalendarClock, onClick: () => openEd(task, "resched") },
      { label: "Carry over", onClick: () => carryTaskToToday(task) },
      { label: "Skip", onClick: () => skipTask(task) },
      { label: "Delete", icon: Delete, danger: true, onClick: () => openDeleteChoice(task) },
    ];

    if (compact) {
      return (
        <div
          key={task.id}
          className="zs-area-task-compact-row"
          data-layout="compact"
        >
          {tick}
          <div className="zs-area-task-compact-main">
            <span className="zs-area-task-compact-title">{task.title}</span>
            <span className="zs-area-task-compact-priority">{priority}</span>
          </div>
          <div className="zs-area-task-compact-meta">
            {taskIsLocked && <span className="zs-area-task-status zs-area-task-status--locked">Locked</span>}
            {status === "Overdue" && <span className="zs-area-task-status zs-area-task-status--overdue">Overdue</span>}
            <span className="zs-area-task-compact-time">
              <CalendarClock aria-hidden="true" size={14} strokeWidth={1.75} />
              {compactSchedule}
            </span>
          </div>
          <OverflowMenu label={`Actions for ${task.title}`} items={menuItems} />
        </div>
      );
    }

    return (
      <Card
        key={task.id}
        className={`zs-area-task-card flex flex-col${isDone ? " zs-area-task-card--done" : ""}`}
        style={{
          "--zs-area-accent": CATEGORY_ACCENTS[task.cat] || "var(--blue)",
          padding: isDone ? "8px 12px" : 12,
          border: "1px solid var(--hair)",
          borderRadius: "var(--radius-lg)",
          boxShadow: "var(--shadow-md)",
          opacity: isDone ? 0.7 : 1,
        }}
      >
        <div className="zs-area-task-header flex items-center gap-2 min-w-0">
          {tick}
          <p
            className="zs-area-task-title flex-1 min-w-0"
            style={{
              color: C.t1,
              textDecoration: isDone ? "line-through" : "none",
              fontSize: "calc(16px * var(--fs-scale))",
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
        <div className="zs-area-task-meta">
          <span className="zs-area-task-id font-mono shrink-0" style={{ color: isDone ? C.t1 : C.t2 }}>{task.id}</span>
          {priority}
          {taskIsLocked && <span className="zs-area-task-status zs-area-task-status--locked">Locked</span>}
          {status === "Overdue" && <span className="zs-area-task-status zs-area-task-status--overdue">Overdue</span>}
          {isDone && (
            <span className="zs-area-task-status zs-area-task-status--done">
              <Check aria-hidden="true" size={13} strokeWidth={2.25} />
              Done
            </span>
          )}
          {status === "Skipped" && <Badge tone="neutral">Skipped</Badge>}
        </div>
        <div className="zs-area-task-schedule-row" style={{ color: isDone ? C.t1 : C.t2 }}>
          <span className="zs-area-task-category">
            <span aria-hidden="true" className="zs-area-task-category-dot" style={{ background: "var(--zs-area-accent)" }} />
            <span className="truncate">{task.cat}</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="zs-area-task-date">
            <CalendarDays aria-hidden="true" size={13} strokeWidth={1.75} />
            <span className="truncate">{dateLabel}</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="zs-area-task-time">
            <Clock aria-hidden="true" size={13} strokeWidth={1.75} />
            <span className="shrink-0 tabular-nums">{timeLabel}</span>
          </span>
        </div>
        {task.notes && (
          <p className="zs-area-task-notes" style={{ color: isDone ? C.t1 : C.t2 }}>{task.notes}</p>
        )}
        {!isDone && !taskIsLocked && (
          <div className="zs-area-task-actions flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              className="flex-1"
              style={{ "--zs-button-height": "32px" }}
              onClick={() => completeTask(task)}
            >
              Complete
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="zs-area-task-reschedule flex-1"
              style={{ "--zs-button-height": "32px" }}
              onClick={() => openEd(task, "resched")}
            >
              Reschedule
            </Button>
          </div>
        )}
      </Card>
    );
  };

  return (
    <div className="space-y-3">
      <div
        className={compact ? "zs-area-task-compact-list" : "space-y-3 zs-area-task-list"}
        data-layout={compact ? "compact" : "card"}
      >
        <p className="text-xs" style={{ color: C.t2 }}>{selArea || "All areas"} {"\u00b7"} {areaList.length} item{areaList.length === 1 ? "" : "s"}</p>
        {areaList.length ? areaList.map(renderTask) : <Empty>{q ? "No tasks match your search." : "Nothing here yet."}</Empty>}
      </div>
      {!off.Finance && (
        <Card
          className="space-y-4"
          style={{ padding: "var(--space-4)", borderRadius: "var(--radius-lg)" }}
        >
          <section className="space-y-1">
            <p style={{ fontSize: "var(--fs-sm)", color: "var(--t2)", fontWeight: 600 }}>
              Finance {"\u00b7"} {baseCur} {"\u00b7"} this month
            </p>
            <p
              className="tabular-nums"
              style={{ color: net >= 0 ? "var(--em)" : "var(--red)", fontSize: "clamp(24px, 7vw, 30px)", lineHeight: 1.15, fontWeight: 700 }}
            >
              {net < 0 ? "\u2212" : ""}{baseCur} {fm(Math.abs(net))}
            </p>
          </section>

          <div className="grid grid-cols-2 gap-2">
            {[
              { label: "Income", amount: totInc, icon: ArrowDownLeft, color: "var(--em)" },
              { label: "Expenses", amount: totExp, icon: ArrowUpRight, color: "var(--red)" },
            ].map(({ label, amount, icon: Icon, color }) => (
              <div
                key={label}
                className="min-w-0 space-y-1 rounded-xl p-3"
                style={{ background: "var(--bg)", border: "1px solid var(--line)" }}
              >
                <span className="inline-flex items-center gap-1.5" style={{ fontSize: "var(--fs-sm)", color: "var(--t2)" }}>
                  <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                  {label}
                </span>
                <p className="tabular-nums break-words" style={{ color, fontSize: "var(--fs-md)", fontWeight: 700 }}>
                  {baseCur} {fm(amount)}
                </p>
              </div>
            ))}
          </div>

          <section className="space-y-4">
            <div className="space-y-2">
              <div className="flex min-w-0 items-center justify-between gap-2">
                <span style={{ fontSize: "var(--fs-sm)", color: "var(--t2)", fontWeight: 600 }}>Monthly budget</span>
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
              <div className="flex items-center justify-between gap-2">
                <span className="tabular-nums" style={{ fontSize: "var(--fs-xs)", color: "var(--t2)" }}>
                  {fm(totExp)} spent of {fm(budget)}
                </span>
                <span className="tabular-nums whitespace-nowrap" style={{ fontSize: "var(--fs-xs)", color: totExp > budget ? "var(--red)" : "var(--em)", fontWeight: 600 }}>
                  {totExp > budget ? `Over ${baseCur} ${fm(totExp - budget)}` : `${baseCur} ${fm(budgetRemaining)} left`}
                </span>
              </div>
              <Bar height={6} pct={bPct} color={bPct >= 100 ? "var(--red)" : bPct >= 80 ? "var(--am)" : "var(--blue)"} />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span style={{ fontSize: "var(--fs-sm)", color: "var(--t2)", fontWeight: 600 }}>Credit</span>
                <span className="tabular-nums whitespace-nowrap" style={{ fontSize: "var(--fs-sm)" }}>
                  {fm(credUsed)} / {fm(CREDIT_LIMIT)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span style={{ fontSize: "var(--fs-xs)", color: "var(--t2)" }}>Used</span>
                <span className="tabular-nums whitespace-nowrap" style={{ fontSize: "var(--fs-xs)", color: "var(--em)", fontWeight: 600 }}>
                  {baseCur} {fm(creditRemaining)} available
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

          <section className="zs-finance-add-entry space-y-3">
            <style>{`
              .zs-finance-entry-kind .zs-segmented__surface,
              .zs-finance-add .zs-button__surface {
                transition: background-color var(--dur) var(--ease), color var(--dur) var(--ease), transform var(--dur-fast) var(--ease), filter var(--dur-fast) var(--ease);
              }
              .zs-finance-add .zs-button__surface {
                width: 100%;
              }
              .zs-finance-add--split .zs-button__surface {
                border-top-left-radius: 0;
                border-bottom-left-radius: 0;
              }
              @media (prefers-reduced-motion: reduce) {
                .zs-finance-entry-kind .zs-segmented__surface,
                .zs-finance-add .zs-button__surface {
                  transition: none;
                }
              }
            `}</style>
            <p style={{ fontSize: "var(--fs-md)", fontWeight: 600 }}>Add entry</p>
            <div className="zs-finance-entry-kind">
              <SegmentedControl
                options={[
                  { value: "shopping", label: <span style={{ fontSize: "var(--fs-xs)" }}>Shop</span>, icon: ShoppingCart, color: "var(--blue)" },
                  { value: "expense", label: <span style={{ fontSize: "var(--fs-xs)" }}>Expense</span>, color: "var(--danger)" },
                  { value: "income", label: <span style={{ fontSize: "var(--fs-xs)" }}>Income</span>, color: "var(--success)" },
                  { value: "credit", label: <span style={{ fontSize: "var(--fs-xs)" }}>Credit</span>, color: "var(--warn)" },
                ]}
                height={40}
                value={txf.shopping ? "shopping" : txf.inc ? "income" : txf.credit ? "credit" : "expense"}
                onChange={(kind) => {
                  if (kind === "shopping") setTxf({ ...txf, shopping: true, inc: false, credit: false });
                  else if (kind === "income") setTxf({ ...txf, shopping: false, inc: true, credit: false });
                  else setTxf({ ...txf, shopping: false, inc: false, credit: kind === "credit" });
                }}
              />
            </div>
            {txf.shopping ? (
              <div className="space-y-2">
                <input
                  value={txf.name}
                  maxLength={30}
                  onChange={(event) => { setTxf({ ...txf, name: event.target.value }); setShoppingError(""); }}
                  onKeyDown={(event) => { if (event.key === "Enter") submitShopping(); }}
                  placeholder="Item (e.g. Rice)"
                  aria-label="Shopping item name"
                  className="w-full min-w-0 rounded-xl px-3 py-2 text-sm outline-none"
                  style={{ background: "var(--bg)", color: "var(--t1)" }}
                />
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    inputMode="decimal"
                    value={txf.qty}
                    onChange={(event) => { setTxf({ ...txf, qty: event.target.value }); setShoppingError(""); }}
                    placeholder="Quantity"
                    aria-label="Shopping quantity"
                    className="min-w-0 flex-1 rounded-xl px-3 outline-none"
                    style={{ height: 36, background: "var(--bg)", color: "var(--t1)" }}
                  />
                  <div className="flex min-w-0 shrink-0 gap-1" role="radiogroup" aria-label="Quantity unit" style={{ width: "66%", maxWidth: 176 }}>
                    {SHOPPING_UNITS.map((unit) => (
                      <button
                        key={unit}
                        type="button"
                        role="radio"
                        aria-checked={txf.unit === unit}
                        onClick={() => setTxf({ ...txf, unit })}
                        className="min-w-0 flex-1 rounded-lg"
                        style={{
                          height: 36,
                          padding: "0 2px",
                          border: "1px solid var(--line)",
                          background: txf.unit === unit ? "var(--blue)" : "var(--card)",
                          color: txf.unit === unit ? "var(--on-blue)" : "var(--t2)",
                          fontSize: "var(--fs-xs)",
                          fontWeight: 600,
                        }}
                      >
                        {unit}
                      </button>
                    ))}
                  </div>
                </div>
                {shoppingError && <p role="alert" style={{ color: "var(--red)", fontSize: "var(--fs-xs)" }}>{shoppingError}</p>}
                <Button variant="primary" size="sm" className="zs-finance-add w-full" onClick={submitShopping}>Add</Button>
              </div>
            ) : (
              <div className="space-y-2">
                <input
                  value={txf.name}
                  maxLength={30}
                  onChange={(event) => setTxf({ ...txf, name: event.target.value })}
                  placeholder="Name (e.g. Groceries)"
                  aria-label="Entry name"
                  className="w-full min-w-0 rounded-xl px-3 py-2 text-sm outline-none"
                  style={{ background: "var(--bg)", color: "var(--t1)" }}
                />
                <div className="flex min-w-0 gap-0">
                  <input
                    type="number"
                    min="0"
                    inputMode="decimal"
                    value={txf.amt}
                    onChange={(event) => setTxf({ ...txf, amt: event.target.value })}
                    placeholder={txf.inc ? "Income amount" : txf.credit ? "Credit amount" : "Expense amount"}
                    aria-label={txf.inc ? "Income amount" : txf.credit ? "Credit amount" : "Expense amount"}
                    className="min-w-0 flex-1 rounded-xl rounded-r-none px-3 py-2 text-sm outline-none"
                    style={{ height: 44, flex: 1, background: "var(--bg)", color: "var(--t1)" }}
                  />
                  <Button
                    variant="primary"
                    size="md"
                    className="zs-finance-add zs-finance-add--split shrink-0"
                    style={{ width: 88, minWidth: 88, maxWidth: 88, minHeight: 44, padding: 0, "--zs-button-height": "44px", "--blue": `var(--${addEntryTone})`, "--on-blue": `var(--on-${addEntryTone})` }}
                    onClick={addTx}
                  >
                    Add
                  </Button>
                </div>
              </div>
            )}

            <div className="space-y-1">
              <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)", fontWeight: 600 }}>To buy ({toBuy.length})</p>
              {toBuy.map(renderShoppingRow)}
              {bought.length > 0 && (
                <Accordion title={`Bought (${bought.length})`} icon={Check}>
                  {bought.map(renderShoppingRow)}
                </Accordion>
              )}
              {pendingShoppingPrice && (
                <div className="space-y-2 border-b px-3 py-2" style={{ borderColor: "var(--line)" }}>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      value={shoppingPrice}
                      onChange={(event) => { setShoppingPrice(event.target.value); setShoppingPriceError(""); }}
                      placeholder="Price (optional)"
                      aria-label={`Price for ${pendingShoppingPrice.name} (optional)`}
                      className="min-w-0 flex-1 rounded-xl px-3 outline-none"
                      style={{ height: 36, background: "var(--bg)", border: "1px solid var(--line)", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
                    />
                    <Button size="sm" onClick={() => saveShoppingPrice(pendingShoppingPrice)}>Save</Button>
                    <Button variant="ghost" size="sm" onClick={() => { setPendingPriceId(null); setShoppingPriceError(""); }}>Skip</Button>
                  </div>
                  {shoppingPriceError && <p role="alert" style={{ color: "var(--red)", fontSize: "var(--fs-xs)" }}>{shoppingPriceError}</p>}
                </div>
              )}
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
