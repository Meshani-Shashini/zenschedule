import { Bar } from "../components/Bar";
import { Card } from "../components/Card";
import { Empty } from "../components/Empty";

export const Dash = ({ data, actions }) => {
  const {
    C,
    baseCur,
    dDone,
    dOverdue,
    dSkipped,
    dTot,
    dashItems,
    effSpan,
    effWH,
    finAllPend,
    fmt,
    fm,
    hm,
    isOverridden,
    monthDone,
    monthOverdue,
    monthSkipped,
    net,
    priBadge,
    wst,
  } = data;
  const { openChecklist, openHabits } = actions;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold">Dashboard</h2>
      <div className="grid grid-cols-2 gap-3">
        {[
          ["Today", dDone + "/" + dTot + " done", dSkipped + " skipped \u00b7 " + dOverdue + " overdue", C.blue],
          ["Net balance", baseCur + " " + (net < 0 ? "\u2212" : "") + fm(Math.abs(net)), "this month", net >= 0 ? C.em : C.red],
          ["Pending bills", baseCur + " " + fm(finAllPend), "all dates", C.am],
          ["Month tasks", monthDone + " done", monthSkipped + " skipped \u00b7 " + monthOverdue + " overdue", C.em],
        ].map(([label, value, sub, color]) => (
          <Card key={label}>
            <p className="text-xs" style={{ color: C.t2 }}>{label}</p>
            <p className="text-base font-bold tabular-nums" style={{ color }}>{value}</p>
            <p className="text-xs" style={{ color: C.t3 }}>{sub}</p>
          </Card>
        ))}
      </div>
      <Card className="space-y-1.5">
        <p className="text-xs" style={{ color: C.t2 }}>Working hours today {"\u00b7"} {fmt(effWH.start)}{"\u2013"}{fmt(effWH.end)} {isOverridden ? "(custom)" : "(default)"}</p>
        <Bar pct={Math.min(100, Math.round((wst.used / effSpan) * 100))} color={C.blue} />
        <p className="text-xs tabular-nums">
          Scheduled work {hm(wst.used)} {"\u00b7"} Free {hm(wst.free)}
          {wst.over > 0 && <span style={{ color: C.am }}> {"\u00b7"} Overtime {hm(wst.over)}</span>}
        </p>
      </Card>
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.blue }}>Up next today</p>
        {dashItems.length === 0 && <Empty>Nothing pending today.</Empty>}
        {dashItems.map((task) => (
          <Card key={task.id} className="flex items-center gap-2">
            <span className="text-xs tabular-nums font-semibold" style={{ color: C.blue }}>{fmt(task.t)}</span>
            <span className="flex-1 min-w-0 truncate text-sm">{task.title}</span>
            {priBadge(task)}
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={openHabits} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>{"\ud83d\udd25"} Habits & Goals</button>
        <button onClick={openChecklist} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>{"\ud83d\uded2"} Checklist</button>
      </div>
    </div>
  );
};
