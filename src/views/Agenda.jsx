import { Bar } from "../components/Bar";
import { Card } from "../components/Card";
import { Empty } from "../components/Empty";
import { TaskRow } from "../components/TaskRow";

export const Agenda = ({ data, actions }) => {
  const {
    C,
    addDays,
    agendaDates,
    backlog,
    baseCur,
    BADGES,
    dDone,
    dOverdue,
    dPct,
    dSkipped,
    dTot,
    done,
    extras,
    finAllPend,
    finTotal,
    fmt,
    isoToFmt,
    openB,
    priBadge,
    selDate,
    shown,
    todayNow,
    vBacklog,
    drawer,
  } = data;
  const {
    openDeleteChoice,
    openEd,
    schedule,
    setDrawer,
    setOpenB,
    toggleDone,
    setSortPri,
    sortPri,
    ChevronDown,
    ChevronUp,
    Check,
    fm,
  } = actions;

  return (
    <div className="space-y-4">
      {shown.length === 0 && extras.length === 0 && backlog.length === 0 && (
        <Card className="space-y-2">
          <p className="text-sm font-semibold">Welcome to ZenSchedule</p>
          <p className="text-xs" style={{ color: C.t2 }}>Tap + Add to create your first task, or open Health to add medications.</p>
        </Card>
      )}
      <Card className="space-y-1.5">
        <div className="flex justify-between text-xs">
          <span className="font-semibold">{dDone}/{dTot} Completed {"\u2022"} {dPct}%</span>
          <span className="flex items-center gap-3">
            <button onClick={() => setSortPri(!sortPri)} className="underline font-semibold" style={{ color: C.blue }} aria-label="Toggle sort order">Sort: {sortPri ? "Priority" : "Time"}</button>
            <span style={{ color: C.t2 }}>{selDate === todayNow ? "Today" : isoToFmt(selDate, "DMY")}</span>
          </span>
        </div>
        <Bar pct={dPct} color={dPct === 100 ? C.em : C.blue} />
        <p className="text-xs" style={{ color: C.t2 }}>{dSkipped} skipped {"\u00b7"} {dOverdue} overdue {"\u00b7"} skipped excluded</p>
        {(finTotal.n > 0 || finAllPend > 0) && (
          <div className="text-xs space-y-0.5" style={{ color: C.t2 }}>
            {finTotal.n > 0 && <p>Bills this day: <b style={{ color: C.t1 }}>{baseCur} {fm(finTotal.sum)}</b> {"\u00b7"} Paid {fm(finTotal.paid)} {"\u00b7"} Pending {fm(finTotal.pend)}</p>}
            <p>All pending bills: <b style={{ color: C.am }}>{baseCur} {fm(finAllPend)}</b></p>
          </div>
        )}
      </Card>
      {shown.length > 0 ? agendaDates.map((date) => (
        <div key={date}>
          <h3 className="text-sm font-semibold mb-2">
            {date === todayNow ? "Today" : date === addDays(todayNow, 1) ? "Tomorrow" : new Date(date + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long" })}
            {" "}<span className="font-normal text-xs" style={{ color: C.t2 }}>{"\u00b7"} {date}</span>
          </h3>
          <div className="space-y-2">
            {shown.filter((task) => task.date === date).map((task) => (
              <TaskRow key={task.id} t={task} done={done} C={C} fmt={fmt} BADGES={BADGES} priBadge={priBadge} openEd={openEd} toggleDone={toggleDone} Check={Check} />
            ))}
          </div>
        </div>
      )) : <Empty>Nothing scheduled for {selDate === todayNow ? "today" : selDate}.</Empty>}
      {vBacklog.length > 0 && (
        <Card className="border" style={{ background: C.card, borderColor: C.line }}>
          <button onClick={() => setDrawer(!drawer)} className="w-full flex justify-between items-center text-sm font-semibold">
            Unassigned backlog ({vBacklog.length}){drawer ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
          </button>
          {drawer && vBacklog.map((item) => (
            <div key={item.id} className="flex items-center gap-2 pt-3">
              {item.img && <img src={item.img} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0" />}
              <div className="flex-1 min-w-0" onClick={() => item.text && setOpenB(openB === item.id ? null : item.id)}>
                <span className="text-[10px] font-semibold" style={{ color: C.am }}>{item.id}</span>
                <p className="text-sm truncate">{item.title}</p>
                {item.notes && <p className="text-xs" style={{ color: C.t2, display: "-webkit-box", WebkitLineClamp: openB === item.id ? 99 : 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{item.notes}</p>}
                {openB === item.id && item.text && <pre className="text-[11px] whitespace-pre-wrap mt-1 p-2 rounded-lg" style={{ background: C.bg, color: C.t2 }}>{item.text}</pre>}
                {item.text && openB !== item.id && <span className="text-[10px]" style={{ color: C.blue }}>Tap to view full text</span>}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button onClick={() => schedule(item)} aria-label={"Schedule " + item.title} className="h-11 px-3 text-xs font-semibold rounded-lg" style={{ background: "#0084FF22", color: C.blue }}>+ Schedule</button>
                <button onClick={() => openDeleteChoice(item)} aria-label={"Delete " + item.title} className="w-11 h-11 text-sm rounded-lg" style={{ background: C.line, color: C.red }}>{"\u2715"}</button>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
};
