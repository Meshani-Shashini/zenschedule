import { Bar } from "../components/Bar";
import { Card } from "../components/Card";
import { Chip } from "../components/Chip";
import { Empty } from "../components/Empty";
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
    const when = task.t != null ? (task.date !== todayNow ? task.date + " " : "") + data.fmt(task.t) : "Unscheduled";
    const status = taskStatus(task, done, skipped, { today: todayNow, nowMin });
    const overdueActions = status === "Overdue" ? (
      <div className="grid grid-cols-4 gap-1 mt-2">
        <button onClick={() => completeTask(task)} className="h-11 rounded-lg text-[10px] font-semibold" style={{ background: C.em, color: "#fff" }}>Complete</button>
        <button onClick={() => openEd(task, "resched")} className="h-11 rounded-lg text-[10px] font-semibold" style={{ background: C.card, color: C.blue }}>Reschedule</button>
        <button onClick={() => carryTaskToToday(task)} className="h-11 rounded-lg text-[10px] font-semibold" style={{ background: C.card, color: C.am }}>Carry over</button>
        <button onClick={() => skipTask(task)} className="h-11 rounded-lg text-[10px] font-semibold" style={{ background: C.card, color: C.t3 }}>Skip</button>
      </div>
    ) : null;
    const tick = <button onClick={() => toggleDone(task)} aria-label="Toggle complete" className="w-6 h-6 shrink-0 rounded-full border flex items-center justify-center" style={{ borderColor: isDone ? C.em : C.line, background: isDone ? C.em : "transparent" }}>{isDone && <Check size={14} color="#fff" />}</button>;
    const taskActions = (
      <div className="flex gap-1 shrink-0">
        <button onClick={() => openEd(task, "edit")} aria-label={"Edit " + task.title} className="w-11 h-11 rounded-lg flex items-center justify-center" style={{ background: C.line, color: C.t2 }}><Pencil size={16} /></button>
        <button onClick={() => openEd(task, "resched")} aria-label={"Reschedule " + task.title} className="w-11 h-11 rounded-lg flex items-center justify-center" style={{ background: C.line, color: C.blue }}><CalendarClock size={16} /></button>
        <button onClick={() => openDeleteChoice(task)} aria-label={"Delete " + task.title} className="w-11 h-11 rounded-lg flex items-center justify-center" style={{ background: C.line, color: C.red }}>{"\u2715"}</button>
      </div>
    );
    const tag = <span className="text-[10px] font-semibold" style={{ color: task.id.startsWith("BK") ? C.am : C.blue }}>{task.id}</span>;
    const lockedBadge = isLocked(task.id) ? <span className="text-[10px] ml-1.5" style={{ color: C.t3 }}>{"\ud83d\udd12"} Locked</span> : null;
    const priority = priBadge(task);
    const titleStyle = { color: isDone ? C.t3 : C.t1, textDecoration: isDone ? "line-through" : "none" };

    return compact ? (
      <div key={task.id} className="flex items-center gap-2 rounded-xl px-2.5 py-2" style={{ background: C.card }}>
        {tick}
        <div className="flex-1 min-w-0 flex items-center gap-1.5">{tag}{lockedBadge}<span className="text-sm truncate" style={titleStyle}>{task.title}</span></div>
        <span className="text-[11px] tabular-nums shrink-0" style={{ color: C.t2 }}>{task.t != null ? data.fmt(task.t) : "\u2014"}</span>
        {taskActions}
      </div>
    ) : (
      <Card key={task.id} className="space-y-1">
        <div className="flex gap-3 items-start">
          <span className="mt-0.5">{tick}</span>
          <div className="flex-1 min-w-0">
            {tag}{lockedBadge}{priority}
            {status === "Overdue" && <span className="text-[10px] font-semibold ml-1.5" style={{ color: C.red }}>Overdue</span>}
            {status === "Skipped" && <span className="text-[10px] font-semibold ml-1.5" style={{ color: C.t3 }}>Skipped</span>}
            <p className="text-sm" style={titleStyle}>{task.title}</p>
            {task.notes && <p className="text-xs" style={{ color: C.t3 }}>{task.notes}</p>}
            <p className="text-[11px] mt-0.5" style={{ color: C.t2 }}>{task.cat} {"\u00b7"} {when}</p>
          </div>
          {taskActions}
        </div>
        {overdueActions}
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
        <Card className="space-y-3">
          <p className="text-sm font-semibold">Finance overview <span className="text-xs font-normal" style={{ color: C.t2 }}>{"\u00b7"} {baseCur} {"\u00b7"} this month</span></p>
          <div className="rounded-xl p-3" style={{ background: C.bg }}>
            <p className="text-xs" style={{ color: C.t2 }}>Net balance (income {"\u2212"} expenses)</p>
            <p className="text-xl font-bold tabular-nums" style={{ color: net >= 0 ? C.em : C.red }}>{net < 0 ? "\u2212" : ""}{baseCur} {fm(Math.abs(net))}</p>
            <p className="text-xs tabular-nums" style={{ color: C.t2 }}>Income {fm(totInc)} {"\u2212"} Expenses {fm(totExp)}</p>
          </div>
          <div>
            <div className="flex justify-between items-center text-xs mb-1">
              <span style={{ color: C.t2 }}>Monthly budget (spent / budget)</span>
              {budEdit ? <input type="number" autoFocus value={budget} onChange={(event) => setBudget(+event.target.value || 0)} onBlur={() => setBudEdit(false)} className="w-28 text-right rounded-lg px-2 py-1 outline-none" style={{ background: C.bg, color: C.t1 }} /> : <button onClick={() => setBudEdit(true)} className="tabular-nums underline decoration-dotted" aria-label="Edit monthly budget">{fm(totExp)} / {fm(budget)}</button>}
            </div>
            <Bar pct={bPct} color={bPct >= 100 ? C.red : bPct >= 85 ? C.am : C.blue} />
            {totExp > budget && <p className="text-xs mt-1" style={{ color: C.red }}>Over budget by {baseCur} {fm(totExp - budget)}</p>}
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1"><span style={{ color: C.t2 }}>Credit balance (used / limit)</span><span className="tabular-nums">{fm(credUsed)} / {fm(CREDIT_LIMIT)}</span></div>
            <Bar pct={cPct} color={cPct >= 85 ? C.red : C.am} />
            <div className="flex gap-2 mt-2">
              <input type="number" min="0" inputMode="decimal" value={cpAmt} onChange={(event) => setCpAmt(event.target.value)} placeholder="Pay off credit card" className="flex-1 min-w-0 rounded-xl px-3 py-2 text-sm outline-none" style={{ background: C.bg, color: C.t1 }} />
              <button onClick={payCredit} className="rounded-xl px-3 py-2 text-sm font-semibold shrink-0" style={{ background: C.blue, color: "#fff" }}>Pay</button>
            </div>
          </div>
          {fRows.map((row) => (
            <div key={row.k} className="flex justify-between items-center text-sm border-t pt-2" style={{ borderColor: C.line }}>
              <span className="min-w-0 truncate">
                {row.name}{row.credit && <span className="text-[10px] ml-1.5" style={{ color: C.am }}>{"\ud83d\udcb3"} Credit</span>}
                {row.rcpt && <button onClick={() => setRcView(row.rcpt)} className="ml-1.5" aria-label="View receipt">{"\ud83e\uddfe"}</button>}
              </span>
              <span className="flex items-center gap-2 shrink-0">
                <span className="tabular-nums" style={{ color: row.inc ? C.em : C.red }}>{row.inc ? "+" : "\u2212"}{fm(row.amt)}</span>
                {row.led && <button onClick={() => setLedger((ledger) => ledger.filter((item) => item.id !== row.k))} aria-label={"Remove " + row.name} className="text-xs px-1" style={{ color: C.t3 }}>{"\u2715"}</button>}
              </span>
            </div>
          ))}
          <div className="space-y-2 border-t pt-3" style={{ borderColor: C.line }}>
            <p className="text-xs font-semibold" style={{ color: C.t2 }}>Add income or expense ({baseCur})</p>
            <div className="flex gap-2">
              <input value={txf.name} maxLength={30} onChange={(event) => setTxf({ ...txf, name: event.target.value })} placeholder="Name (e.g. Groceries)" className="flex-1 min-w-0 rounded-xl px-3 py-2 text-sm outline-none" style={{ background: C.bg, color: C.t1 }} />
              <input type="number" min="0" inputMode="decimal" value={txf.amt} onChange={(event) => setTxf({ ...txf, amt: event.target.value })} placeholder="Amount" className="w-24 rounded-xl px-3 py-2 text-sm outline-none" style={{ background: C.bg, color: C.t1 }} />
            </div>
            <div className="flex gap-2 flex-wrap items-center">
              <Chip on={!txf.inc} onClick={() => setTxf({ ...txf, inc: false })}>Expense</Chip>
              <Chip on={txf.inc} onClick={() => setTxf({ ...txf, inc: true, credit: false })}>Income</Chip>
              {!txf.inc && <Chip on={txf.credit} onClick={() => setTxf({ ...txf, credit: !txf.credit })}>{"\ud83d\udcb3"} Credit</Chip>}
              <button onClick={addTx} className="ml-auto rounded-xl px-4 py-2 text-sm font-semibold" style={{ background: C.blue, color: "#fff" }}>Add</button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
};
