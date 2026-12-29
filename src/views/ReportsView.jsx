import { Activity, ClipboardList, Download, History, Share2 } from "lucide-react";
import { Bar } from "../components/Bar";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { OptionPicker } from "../components/PickerSheet";
import { SegmentedControl } from "../components/SegmentedControl";
import { CATEGORY_ACCENTS } from "../lib/categoryColors";
import "./reports.css";

const STATUS_TONES = {
  Done: "success",
  Skipped: "neutral",
  Overdue: "danger",
  Pending: "accent",
};

const formatReportDate = (date) => {
  if (!date) return "Undated";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" })
    .format(new Date(`${date}T00:00:00`));
};

export const ReportsView = ({ data, actions, lockedContent }) => {
  const {
    C,
    adh,
    baseCur,
    done,
    fmt,
    fm,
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

  const reportYears = [...new Set(repRows.map((task) => task.date && task.date.slice(0, 4)).filter(Boolean))].sort();
  const reportYear = reportYears.length > 1
    ? `${reportYears[0]}-${reportYears[reportYears.length - 1]}`
    : reportYears[0] || monthKey.slice(0, 4);
  const reportGroups = [];
  repRows.forEach((task) => {
    const key = task.date || "";
    const lastGroup = reportGroups[reportGroups.length - 1];
    if (!lastGroup || lastGroup.key !== key) reportGroups.push({ key, tasks: [task] });
    else lastGroup.tasks.push(task);
  });
  const taskStatusTiles = [
    { label: "Done", count: monthCounts.done, color: "var(--em)" },
    { label: "Skipped", count: monthCounts.skipped, color: "var(--t2)" },
    { label: "Overdue", count: monthCounts.overdue, color: "var(--red)" },
    { label: "Pending", count: monthCounts.pending, color: "var(--blue)" },
  ];

  return (
    <div className="zs-reports">
      <h2 className="zs-reports__title">Reports</h2>
      <div className="zs-reports__filters">
        <SegmentedControl
          height={36}
          value={repF.p}
          onChange={(period) => setRepF({ ...repF, p: period })}
          options={[
            { value: "month", label: "This month" },
            { value: "all", label: "All time" },
          ]}
        />
        <OptionPicker
          label="Category"
          ariaLabel="Category filter"
          value={repF.c}
          onChange={(category) => setRepF({ ...repF, c: category })}
          options={repCats.map((category) => ({ value: category, label: category }))}
          className="zs-reports__category-picker"
        />
      </div>

      <Card className="zs-reports__financial">
        <p className="zs-reports__eyebrow">Financial summary · {monthKey} · {baseCur}</p>
        <div>
          <p className="zs-reports__net-label">Net balance</p>
          <p className="zs-reports__net-value" style={{ color: net >= 0 ? C.em : C.red }}>
            {net < 0 ? "−" : ""}{fm(Math.abs(net))}
          </p>
        </div>
        <div className="zs-reports__finance-tiles">
          <div className="zs-reports__finance-tile zs-reports__finance-tile--income">
            <span>Income</span>
            <strong>{fm(totInc)}</strong>
          </div>
          <div className="zs-reports__finance-tile zs-reports__finance-tile--expenses">
            <span>Expenses</span>
            <strong>{fm(totExp)}</strong>
          </div>
        </div>
      </Card>

      <section className="zs-reports__status-section" aria-label={`Task status for ${monthKey}`}>
        <h3 className="zs-reports__section-title">Task status · {monthKey}</h3>
        <div className="zs-reports__status-tiles">
          {taskStatusTiles.map(({ label, count, color }) => (
            <div className="zs-reports__status-tile" key={label}>
              <strong style={{ color }}>{count}</strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="zs-reports__log" aria-label="Task log">
        <div className="zs-reports__log-heading">
          <h3 className="zs-reports__section-title">Task log</h3>
          <span>{repRows.length} · {reportYear}</span>
        </div>
        {reportGroups.length > 0 ? reportGroups.map((group) => (
          <Card className="zs-reports__date-group" key={group.key || "undated"}>
            <h4 className="zs-reports__date-heading">{formatReportDate(group.key)}</h4>
            <div className="zs-reports__date-rows">
              {group.tasks.map((task) => {
                const status = taskStatus(task, done, skipped, { today: todayNow, nowMin });
                return (
                  <div className="zs-reports__task-row" key={task.id}>
                    <span className="zs-reports__task-time">{task.t != null ? fmt(task.t) : "—"}</span>
                    <div className="zs-reports__task-main">
                      <p className="zs-reports__task-title">{task.title}</p>
                      <span className="zs-reports__task-category">
                        <span
                          className="zs-reports__category-dot"
                          style={{ background: CATEGORY_ACCENTS[task.cat] || "var(--blue)" }}
                          aria-hidden="true"
                        />
                        {task.cat}
                      </span>
                    </div>
                    <Badge tone={STATUS_TONES[status] || "neutral"}>
                      {status}
                    </Badge>
                  </div>
                );
              })}
            </div>
          </Card>
        )) : (
          <Card className="zs-reports__empty">
            <ClipboardList aria-hidden="true" size={24} />
            <p>No tasks match these filters.</p>
          </Card>
        )}
      </section>

      <section className="zs-reports__adherence">
        <h3 className="zs-reports__section-title">Medication adherence (7 days)</h3>
        {adh.map((item) => (
          <div key={item.id}>
            <div className="flex justify-between text-xs mb-1 gap-2">
              <span className="truncate">{item.name}{item.refill && <span style={{ color: C.am }}> · refill soon</span>}</span>
              <span className="shrink-0">{item.taken}/{item.exp} · {item.pct}%</span>
            </div>
            <Bar pct={item.pct} color={item.pct >= 80 ? C.em : item.pct >= 50 ? C.am : C.red} />
          </div>
        ))}
      </section>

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
