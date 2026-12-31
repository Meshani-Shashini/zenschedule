import { CalendarDays, Clock3, Mic, Pill, Plus, Settings, Check, X } from "lucide-react";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Empty } from "../components/Empty";

const clockLabel = (minutes) => {
  const value = ((minutes % 1440) + 1440) % 1440;
  return new Date(2000, 0, 1, Math.floor(value / 60), value % 60).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

const epochLabel = (epoch) => new Date(epoch * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export const Today = ({ data, actions }) => {
  const {
    date,
    tasks,
    medications,
    backlog = [],
    mealRoutines,
    freeSlots,
    completion,
    syncState,
  } = data;
  const { onQuickAdd, onVoice, onSettings, onTake, onSkip, onComplete, onOpenTask, onAutoSchedule } = actions;
  const events = [
    ...mealRoutines.map((meal) => ({ type: "meal", minute: meal.minutes, meal })),
    ...medications.map((medication) => ({ type: "medication", minute: medication.at, medication })),
    ...tasks.filter((task) => task.t != null).map((task) => ({ type: "task", minute: task.t, task })),
    ...freeSlots.map((slot) => ({ type: "free", minute: slot.startMinute, slot })),
  ].sort((left, right) => left.minute - right.minute || left.type.localeCompare(right.type));
  const dateLabel = new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const statusColor = syncState === "Saved to Drive" ? "var(--em)" : syncState === "Syncing..." ? "var(--am)" : "var(--t2)";

  return (
    <div className="space-y-4 pb-4">
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xl font-bold">{dateLabel}</p>
          <p className="mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs" style={{ background: "var(--card)", color: statusColor }}>
            <span className="h-2 w-2 rounded-full" style={{ background: statusColor }} />
            {syncState}
          </p>
        </div>
        <button type="button" aria-label="Settings" onClick={onSettings} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" style={{ background: "var(--card)", color: "var(--t1)" }}>
          <Settings size={20} />
        </button>
      </header>

      <div className="relative">
        <div className="flex h-12 w-full items-center gap-1 rounded-xl border px-1" style={{ borderColor: "var(--line)", background: "var(--card)" }}>
          <button type="button" onClick={onQuickAdd} className="flex h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 text-left text-sm" style={{ color: "var(--t2)" }}>
            <Plus aria-hidden="true" size={18} />
            <span>Quick Add</span>
          </button>
          <button type="button" aria-label="Add by voice" onClick={onVoice} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg" style={{ color: "var(--blue)" }}>
            <Mic size={18} />
          </button>
        </div>
      </div>

      {completion && (
        <Card className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold">Today</p>
            <p className="text-xs" style={{ color: "var(--t2)" }}>{completion.done} of {completion.total} tasks completed</p>
          </div>
          <CalendarDays size={18} style={{ color: "var(--blue)" }} aria-hidden="true" />
        </Card>
      )}

      {events.length === 0 && backlog.length === 0 && <Empty>Your day is clear. Add a task or medication to get started.</Empty>}
      <div className="relative space-y-3">
        <span aria-hidden="true" className="absolute bottom-3 left-[13px] top-3 w-px" style={{ background: "var(--line)" }} />
        {events.map((event) => {
          if (event.type === "meal") {
            return (
              <div key={`meal-${event.meal.slot}`} className="relative flex min-h-10 items-center gap-3 pl-1">
                <span className="z-10 h-3 w-3 rounded-full border-2" style={{ background: "var(--bg)", borderColor: "var(--t3)" }} />
                <div className="flex flex-1 items-center justify-between border-b pb-2" style={{ borderColor: "var(--line)" }}>
                  <span className="text-xs font-semibold" style={{ color: "var(--t2)" }}>{event.meal.label}</span>
                  <span className="text-xs tabular-nums" style={{ color: "var(--t3)" }}>{clockLabel(event.minute)}</span>
                </div>
              </div>
            );
          }
          if (event.type === "medication") {
            const medication = event.medication;
            const relation = medication.mealRelation
              ? medication.mealRelation.replaceAll("_", " ").toLowerCase()
              : medication.meal;
            const taken = medication.taken;
            return (
              <div key={`med-${medication.id}`} className="relative pl-7">
                <span className="absolute left-[9px] top-4 z-10 h-2.5 w-2.5 rounded-full" style={{ background: "var(--red)" }} />
                <Card className="space-y-2 border-l-4" style={{ borderLeftColor: "var(--red)" }}>
                  <div className="flex items-start gap-2">
                    <Pill size={18} className="mt-0.5 shrink-0" style={{ color: "var(--red)" }} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">{medication.name} <span style={{ color: "var(--t2)" }}>{medication.dose}</span></p>
                      <p className="text-xs" style={{ color: "var(--t2)" }}>{relation} · {clockLabel(medication.at)}</p>
                    </div>
                    <Badge tone={taken ? "success" : "neutral"}>{taken ? "Taken" : "Due"}</Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button size="sm" disabled={taken} icon={Check} onClick={() => onTake(medication)}>{taken ? "Taken" : "Take"}</Button>
                    <Button size="sm" variant="secondary" disabled={taken || medication.skipped} icon={X} onClick={() => onSkip(medication)}>{medication.skipped ? "Skipped" : "Skip"}</Button>
                  </div>
                </Card>
              </div>
            );
          }
          if (event.type === "task") {
            const task = event.task;
            const meeting = task.entry_type === "WORK_CALL" || task.type === "call" || task.type === "meeting";
            const accent = meeting ? "#6366F1" : "#2563EB";
            return (
              <div key={`task-${task.id}`} className="relative pl-7">
                <span className="absolute left-[9px] top-4 z-10 h-2.5 w-2.5 rounded-full" style={{ background: accent }} />
                <Card className="space-y-2 border-l-4" style={{ borderLeftColor: accent, background: meeting ? "#6366F10D" : "#2563EB0D" }}>
                  <button type="button" className="block w-full text-left" onClick={() => onOpenTask(task)}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold">{task.title}</p>
                      <Badge tone={String(task.pri || "Medium").toLowerCase() === "critical" ? "danger" : "neutral"}>{task.pri || "Medium"}</Badge>
                    </div>
                    <p className="mt-1 inline-flex items-center gap-1 text-xs" style={{ color: "var(--t2)" }}><Clock3 size={13} />{clockLabel(task.t)} · {task.dur || task.duration_minutes || 30} min</p>
                  </button>
                  {!task.isDone && <Button variant="secondary" size="sm" onClick={() => onComplete(task)}>Mark done</Button>}
                </Card>
              </div>
            );
          }
          const slot = event.slot;
          return (
            <div key={`free-${slot.start_epoch}`} className="relative pl-7">
              <span className="absolute left-[9px] top-4 z-10 h-2.5 w-2.5 rounded-full border" style={{ borderColor: "var(--t3)", background: "var(--bg)" }} />
              <Card className="flex flex-wrap items-center justify-between gap-2 border-dashed" style={{ borderStyle: "dashed" }}>
                <p className="text-xs" style={{ color: "var(--t2)" }}>Free Slot: {epochLabel(slot.start_epoch)} – {epochLabel(slot.end_epoch)}</p>
                <Button size="sm" variant="secondary" onClick={() => onAutoSchedule(slot)}>+ Auto-Schedule Task</Button>
              </Card>
            </div>
          );
        })}
      </div>
      {backlog.length > 0 && (
        <section className="space-y-2" aria-labelledby="unscheduled-heading">
          <h2 id="unscheduled-heading" className="text-sm font-semibold">Unscheduled</h2>
          {backlog.map((task) => (
            <Card key={task.id} className="flex items-center gap-2">
              <button type="button" onClick={() => onOpenTask(task)} className="min-w-0 flex-1 text-left">
                <p className="truncate text-sm font-semibold">{task.title}</p>
                <p className="text-xs" style={{ color: "var(--t2)" }}>{task.dur || 30} min · Not scheduled</p>
              </button>
              <Button size="sm" variant="secondary" onClick={() => onAutoSchedule(task)}>Auto-Schedule</Button>
            </Card>
          ))}
        </section>
      )}
    </div>
  );
};
