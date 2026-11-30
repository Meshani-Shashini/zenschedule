import { Bar } from "../components/Bar";
import { Card } from "../components/Card";
import { Chip } from "../components/Chip";

export const ReportsView = ({ data, actions, lockedContent }) => {
  const {
    C,
    PRI_COL,
    adh,
    baseCur,
    done,
    fmt,
    fm,
    isoToFmt,
    monthCounts,
    monthKey,
    net,
    nowMin,
    repCats,
    repF,
    repRows,
    skipped,
    taskStatus,
    todayNow,
    totExp,
    totInc,
  } = data;
  const {
    exportCsv,
    exportPdf,
    openHistory,
    openVitals,
    setRepF,
    shareToday,
  } = actions;

  if (lockedContent) return lockedContent;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold">Reports</h2>
      <div className="flex gap-2 items-center flex-wrap">
        <Chip on={repF.p === "month"} onClick={() => setRepF({ ...repF, p: "month" })}>This month</Chip>
        <Chip on={repF.p === "all"} onClick={() => setRepF({ ...repF, p: "all" })}>All time</Chip>
        <select aria-label="Category filter" value={repF.c} onChange={(event) => setRepF({ ...repF, c: event.target.value })} className="rounded-xl px-2 py-1.5 text-sm outline-none ml-auto" style={{ background: C.card, color: C.t1 }}>
          {repCats.map((category) => <option key={category}>{category}</option>)}
        </select>
      </div>
      <Card className="space-y-1 text-sm">
        <p className="text-xs" style={{ color: C.t2 }}>Financial summary {"\u00b7"} {monthKey} {"\u00b7"} {baseCur}</p>
        <p className="flex justify-between"><span>Income</span><b style={{ color: C.em }}>{fm(totInc)}</b></p>
        <p className="flex justify-between"><span>Expenses</span><b style={{ color: C.red }}>{fm(totExp)}</b></p>
        <p className="flex justify-between"><span>Net balance</span><b style={{ color: net >= 0 ? C.em : C.red }}>{net < 0 ? "\u2212" : ""}{fm(Math.abs(net))}</b></p>
      </Card>
      <p className="text-sm font-semibold">Task log ({repRows.length})</p>
      <Card className="grid grid-cols-3 gap-2 text-center">
        <div><p className="text-base font-bold" style={{ color: C.em }}>{monthCounts.done}</p><p className="text-[10px]" style={{ color: C.t2 }}>Done</p></div>
        <div><p className="text-base font-bold" style={{ color: C.t3 }}>{monthCounts.skipped}</p><p className="text-[10px]" style={{ color: C.t2 }}>Skipped</p></div>
        <div><p className="text-base font-bold" style={{ color: C.red }}>{monthCounts.overdue}</p><p className="text-[10px]" style={{ color: C.t2 }}>Overdue</p></div>
      </Card>
      <div className="overflow-x-auto rounded-xl" style={{ background: C.card }}>
        <table className="w-full text-xs">
          <thead><tr style={{ color: C.t2 }}>{["Date", "Time", "Task", "Type", "Priority", "Status"].map((heading) => <th key={heading} className="text-left font-semibold px-2 py-2 whitespace-nowrap">{heading}</th>)}</tr></thead>
          <tbody>
            {repRows.map((task) => {
              const status = taskStatus(task, done, skipped, { today: todayNow, nowMin });
              return (
                <tr key={task.id} className="border-t" style={{ borderColor: C.line }}>
                  <td className="px-2 py-2 whitespace-nowrap tabular-nums">{task.date ? isoToFmt(task.date, "DMY") : "\u2014"}</td>
                  <td className="px-2 py-2 tabular-nums">{task.t != null ? fmt(task.t) : "\u2014"}</td>
                  <td className="px-2 py-2">{task.title}</td>
                  <td className="px-2 py-2">{task.cat}</td>
                  <td className="px-2 py-2" style={{ color: PRI_COL[task.pri || "Medium"] }}>{task.pri || "Medium"}</td>
                  <td className="px-2 py-2" style={{ color: status === "Overdue" ? C.red : status === "Skipped" ? C.t3 : status === "Done" ? C.em : C.t2 }}>{status}</td>
                </tr>
              );
            })}
            {repRows.length === 0 && <tr><td colSpan={6} className="px-2 py-4 text-center" style={{ color: C.t2 }}>No tasks match this filter.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="text-sm font-semibold">Medication adherence (7 days)</p>
      {adh.map((item) => (
        <div key={item.id}>
          <div className="flex justify-between text-xs mb-1 gap-2">
            <span className="truncate">{item.name}{item.refill && <span style={{ color: C.am }}> {"\u00b7"} refill soon</span>}</span>
            <span className="shrink-0">{item.taken}/{item.exp} {"\u00b7"} {item.pct}%</span>
          </div>
          <Bar pct={item.pct} color={item.pct >= 80 ? C.em : item.pct >= 50 ? C.am : C.red} />
        </div>
      ))}
      <div className="grid grid-cols-2 gap-2">
        <button onClick={openHistory} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>{"\ud83d\uddc2"} History</button>
        <button onClick={openVitals} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>{"\ud83e\ude7a"} Vitals log</button>
      </div>
      <button onClick={shareToday} className="w-full rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>{"\ud83d\udcac"} Share this day's schedule (WhatsApp)</button>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={exportCsv} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.blue, color: "#fff" }}>Export CSV</button>
        <button onClick={exportPdf} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>Export PDF</button>
      </div>
    </div>
  );
};
