import { Bar } from "../components/Bar";
import { Badge } from "../components/Badge";
import { Card } from "../components/Card";
import { NowLine } from "../components/NowLine";
import { Empty } from "../components/Empty";
import { TaskRow } from "../components/TaskRow";
import { useStoredImage } from "../hooks/useStoredImage";
import { CalendarPlus, ChevronDown, Trash2 } from "lucide-react";

const BacklogImage = ({ item }) => {
  const image = useStoredImage(item.receiptId, item.img);
  return image ? <img src={image} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0" /> : null;
};

export const Agenda = ({ data, actions }) => {
  const {
    C,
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
    carryTaskToToday,
    skipTask,
    setDrawer,
    setOpenB,
    toggleDone,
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
      <Card className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span style={{ fontSize: "var(--fs-md)", fontWeight: 600 }}>{dDone}/{dTot} done {"\u00b7"} {dPct}%</span>
          <span className="flex items-center gap-1.5 shrink-0">
            {dSkipped > 0 && <Badge tone="neutral">{dSkipped} skipped</Badge>}
            {dOverdue > 0 && <Badge tone="danger">{dOverdue} overdue</Badge>}
          </span>
        </div>
        <Bar pct={dPct} color={dPct === 100 ? C.em : C.blue} height={6} />
        {(finTotal.n > 0 || finAllPend > 0) && (
          <div className="text-xs space-y-0.5" style={{ color: C.t2 }}>
            {finTotal.n > 0 && <p>Bills this day: <b style={{ color: C.t1 }}>{baseCur} {fm(finTotal.sum)}</b> {"\u00b7"} Paid {fm(finTotal.paid)} {"\u00b7"} Pending {fm(finTotal.pend)}</p>}
            <p>All pending bills: <b style={{ color: C.am }}>{baseCur} {fm(finAllPend)}</b></p>
          </div>
        )}
      </Card>
      {selDate === todayNow && <NowLine startMin={0} endMin={1440} />}
      {shown.length > 0 ? agendaDates.map((date) => (
        <div key={date}>
          <div className="space-y-2">
            {shown.filter((task) => task.date === date).map((task) => (
              <TaskRow key={task.id} t={task} done={done} C={C} fmt={fmt} BADGES={BADGES} priBadge={priBadge} openEd={openEd} openDeleteChoice={openDeleteChoice} carryTaskToToday={carryTaskToToday} skipTask={skipTask} toggleDone={toggleDone} Check={Check} />
            ))}
          </div>
        </div>
      )) : <Empty>Nothing scheduled for {selDate === todayNow ? "today" : selDate}.</Empty>}
      {vBacklog.length > 0 && (
        <Card
          className="zs-agenda-backlog-card"
          style={{
            background: "var(--card)",
            border: "1px solid var(--line)",
            borderRadius: "var(--radius-lg)",
            boxShadow: "var(--shadow-md)",
            padding: "8px 12px",
          }}
        >
          <button
            type="button"
            className="zs-agenda-backlog-header"
            aria-expanded={drawer}
            aria-controls="agenda-unassigned-backlog"
            onClick={() => setDrawer(!drawer)}
          >
            <span className="zs-agenda-backlog-heading">Unassigned backlog</span>
            <span className="zs-agenda-backlog-count">{vBacklog.length}</span>
            <ChevronDown aria-hidden="true" size={18} className="zs-agenda-backlog-chevron" />
          </button>
          <div
            id="agenda-unassigned-backlog"
            className="zs-agenda-backlog-collapse"
            data-open={drawer}
            aria-hidden={!drawer}
          >
            <div className="zs-agenda-backlog-collapse__inner">
              {vBacklog.map((item) => (
                <div key={item.id} className="zs-agenda-backlog-row" data-category={item.cat}>
                  <BacklogImage item={item} />
                  <div className="zs-agenda-backlog-copy" onClick={() => item.text && setOpenB(openB === item.id ? null : item.id)}>
                    <div className="zs-agenda-backlog-row-meta">
                      <span className="zs-agenda-backlog-id">{item.id}</span>
                      <span className="zs-agenda-backlog-category">{item.cat}</span>
                    </div>
                    <p className="zs-agenda-backlog-title">{item.title}</p>
                    {item.notes && <p className="zs-agenda-backlog-notes">{item.notes}</p>}
                    {openB === item.id && item.text && <pre className="zs-agenda-backlog-full-text">{item.text}</pre>}
                    {item.text && openB !== item.id && <span className="zs-agenda-backlog-hint">Tap to view full text</span>}
                  </div>
                  <div className="zs-agenda-backlog-actions">
                    <button
                      type="button"
                      onClick={() => schedule(item)}
                      aria-label={"Schedule " + item.title}
                      className="zs-agenda-backlog-schedule"
                    >
                      <span><CalendarPlus aria-hidden="true" size={16} />Schedule</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openDeleteChoice(item)}
                      aria-label={"Delete " + item.title}
                      className="zs-agenda-backlog-delete"
                    >
                      <span><Trash2 aria-hidden="true" size={17} /></span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
};
