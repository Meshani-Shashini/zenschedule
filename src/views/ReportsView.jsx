import { Bar } from "../components/Bar";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Chip } from "../components/Chip";
import { Activity, Download, History, Share2 } from "lucide-react";

export const ReportsView = ({ data, actions, lockedContent }) => {
  const {
    C,
    adh,
    baseCur,
    fmt,
    fm,
    isoToFmt,
    monthCounts,
    monthKey,
    net,
    repCats,
    repF,
    repRows,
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

  const reportYears = [...new Set(repRows.map((task) => task.date && task.date.slice(0, 4)).filter(Boolean))].sort();
  const reportYear = reportYears.length > 1
    ? `${reportYears[0]}-${reportYears[reportYears.length - 1]}`
    : reportYears[0] || monthKey.slice(0, 4);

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
      <p className="text-sm font-semibold">Task log ({repRows.length}) {"\u00b7"} {reportYear}</p>
      <Card className="grid grid-cols-3 gap-2 text-center" style={{ padding: "var(--space-2)" }}>
        <div><p style={{ color: C.em, fontSize: "var(--fs-lg)", fontWeight: 700 }}>{monthCounts.done}</p><p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>Done</p></div>
        <div><p style={{ color: C.t2, fontSize: "var(--fs-lg)", fontWeight: 700 }}>{monthCounts.skipped}</p><p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>Skipped</p></div>
        <div><p style={{ color: C.red, fontSize: "var(--fs-lg)", fontWeight: 700 }}>{monthCounts.overdue}</p><p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>Overdue</p></div>
      </Card>
      <div className="space-y-2">
        {repRows.map((task) => (
          <Card key={task.id} className="space-y-1.5">
            <div className="flex min-w-0 items-start gap-2">
              <span className="shrink-0 font-mono tabular-nums" style={{ color: "var(--blue)", fontSize: "var(--fs-xs)" }}>{task.t != null ? fmt(task.t) : "\u2014"}</span>
              <p
                className="min-w-0 flex-1"
                style={{
                  display: "-webkit-box",
                  overflow: "hidden",
                  WebkitBoxOrient: "vertical",
                  WebkitLineClamp: 2,
                  fontSize: "var(--fs-md)",
                  fontWeight: 600,
                }}
              >
                {task.title}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone="neutral">{task.cat}</Badge>
              <span className="tabular-nums" style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>
                {task.date ? isoToFmt(task.date, "DMY").slice(0, 5) : "\u2014"}
              </span>
            </div>
          </Card>
        ))}
        {repRows.length === 0 && <p className="py-4 text-center" style={{ color: "var(--t2)", fontSize: "var(--fs-sm)" }}>No tasks match this filter.</p>}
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
        <Button variant="secondary" size="sm" icon={History} className="flex-1 min-w-0 [&>.zs-button__surface]:w-full" onClick={openHistory}>History</Button>
        <Button variant="secondary" size="sm" icon={Activity} className="flex-1 min-w-0 [&>.zs-button__surface]:w-full" onClick={openVitals}>Vitals log</Button>
      </div>
      <Button variant="secondary" size="sm" icon={Share2} className="w-full [&>.zs-button__surface]:w-full" onClick={shareToday}>Share this day&apos;s schedule (WhatsApp)</Button>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" size="sm" icon={Download} className="flex-1 min-w-0 [&>.zs-button__surface]:w-full" onClick={exportCsv}>Export CSV</Button>
        <Button variant="secondary" size="sm" icon={Download} className="flex-1 min-w-0 [&>.zs-button__surface]:w-full" onClick={exportPdf}>Export PDF</Button>
      </div>
    </div>
  );
};
