import { Check, Clock3, Mic, Pill, Plus } from "lucide-react";
import { Badge } from "../components/Badge";
import { Card } from "../components/Card";
import { Empty } from "../components/Empty";
import { taskAccent } from "../components/TaskRow";

const clockLabel = (minutes) => {
  const value = ((minutes % 1440) + 1440) % 1440;
  return new Date(2000, 0, 1, Math.floor(value / 60), value % 60).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

const epochLabel = (epoch) => new Date(epoch * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

const TimelineGutter = ({ time, accent }) => (
  <div className="relative flex w-[58px] shrink-0 items-center justify-end pr-3">
    {time && <span className="text-right text-[11px] tabular-nums" style={{ color: "var(--t3)" }}>{time}</span>}
    <span
      aria-hidden="true"
      className="absolute right-0 top-1/2 z-10 h-2 w-2 -translate-y-1/2 rounded-full"
      style={{ background: accent }}
    />
  </div>
);

export const Today = ({ data, actions }) => {
  const {
    tasks,
    medications,
    backlog = [],
    mealRoutines,
    freeSlots,
    syncState,
  } = data;
  const { onQuickAdd, onVoice, onTake, onSkip, onComplete, onOpenTask, onAutoSchedule } = actions;
  const events = [
    ...mealRoutines.map((meal) => ({ type: "meal", minute: meal.minutes, meal })),
    ...medications.map((medication) => ({ type: "medication", minute: medication.at, medication })),
    ...tasks.filter((task) => task.t != null).map((task) => ({ type: "task", minute: task.t, task })),
    ...freeSlots.map((slot) => ({ type: "free", minute: slot.startMinute, slot })),
  ].sort((left, right) => left.minute - right.minute || left.type.localeCompare(right.type));
  const statusColor = ["Saved to Drive", "Saved to iCloud"].includes(syncState)
    ? "var(--em)"
    : syncState === "Syncing..." ? "var(--am)" : "var(--t2)";

  return (
    <div className="space-y-4 pb-4">
      <header className="flex items-start gap-3">
        <p className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs" style={{ background: "var(--card)", color: statusColor }}>
          <span className="h-2 w-2 rounded-full" style={{ background: statusColor }} />
          {syncState}
        </p>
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

      {events.length === 0 && backlog.length === 0 && <Empty>Your day is clear. Add a task or medication to get started.</Empty>}
      <div className="relative space-y-2">
        <span aria-hidden="true" className="absolute bottom-3 left-[55px] top-3 w-px" style={{ background: "var(--line)" }} />
        {events.map((event) => {
          if (event.type === "meal") {
            return (
              <div key={`meal-${event.meal.slot}`} className="flex min-h-8 items-center gap-2">
                <TimelineGutter accent="var(--t3)" />
                <div
                  className="flex min-h-8 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-3 text-xs"
                  style={{ background: "var(--card)", color: "var(--t2)" }}
                >
                  <span className="truncate font-medium">{event.meal.label}</span>
                  <span className="shrink-0 tabular-nums">{clockLabel(event.minute)}</span>
                </div>
              </div>
            );
          }

          if (event.type === "medication") {
            const medication = event.medication;
            const relation = medication.mealRelation
              ? medication.mealRelation.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
              : medication.meal;
            const offset = Number(medication.off);
            const relationDetail = Number.isFinite(offset) && offset !== 0
              ? ` (${Math.abs(offset)} min ${offset < 0 ? "before" : "after"})`
              : "";
            const taken = medication.taken;
            const skipped = medication.skipped;
            return (
              <div key={`med-${medication.id}`} className="flex min-w-0 items-stretch gap-2">
                <TimelineGutter time={clockLabel(medication.at)} accent="#EF4444" />
                <Card
                  className="min-w-0 flex-1"
                  style={{
                    padding: "8px 10px",
                    borderRadius: 12,
                    borderLeft: "3.5px solid #EF4444",
                    background: "color-mix(in srgb, #EF4444 6%, var(--card))",
                  }}
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <Pill size={14} className="shrink-0" style={{ color: "#EF4444" }} aria-hidden="true" />
                    <p className="min-w-0 flex-1 truncate text-sm font-semibold">
                      {medication.name} <span style={{ color: "var(--t2)" }}>{medication.dose}</span>
                    </p>
                    <Badge tone={taken ? "success" : "neutral"}>{taken ? "Taken" : skipped ? "Skipped" : "Due"}</Badge>
                  </div>
                  <p className="truncate text-xs" style={{ color: "var(--t3)" }}>{relation}{relationDetail}</p>
                  <div className="mt-1.5 flex gap-2">
                    <button
                      type="button"
                      disabled={taken}
                      onClick={() => onTake(medication)}
                      className="h-7 rounded-full px-3 text-xs font-semibold disabled:opacity-50"
                      style={{ background: "rgba(16,185,129,.16)", color: "#10B981" }}
                    >
                      {taken ? "Taken" : "Take"}
                    </button>
                    <button
                      type="button"
                      disabled={taken || skipped}
                      onClick={() => onSkip(medication)}
                      className="h-7 rounded-full px-3 text-xs disabled:opacity-50"
                      style={{ background: "var(--line)", color: "var(--t2)" }}
                    >
                      {skipped ? "Skipped" : "Skip"}
                    </button>
                  </div>
                </Card>
              </div>
            );
          }

          if (event.type === "task") {
            const task = event.task;
            const accent = taskAccent(task);
            const medicationTask = task.entry_type === "MEDICATION"
              || task.type === "medication"
              || task.isMedication
              || task.medicationType
              || /^(take|refill|medication|medicine|vitamin|pill)\b/i.test(task.title || "")
              || /\b\d+(?:\.\d+)?\s*(?:mg|ml|mcg|g)\b/i.test(task.title || "");
            const meeting = ["APPOINTMENT", "WORK_CALL"].includes(task.entry_type)
              || task.type === "call" || task.type === "meeting" || task.code === "OM";
            if (medicationTask) {
              return (
                <div key={`task-${task.id}`} className="flex min-w-0 items-stretch gap-2">
                  <TimelineGutter time={clockLabel(task.t)} accent="#EF4444" />
                  <Card
                    className="min-w-0 flex-1"
                    style={{
                      padding: "8px 10px",
                      borderRadius: 12,
                      borderLeft: "3.5px solid #EF4444",
                      background: "color-mix(in srgb, #EF4444 6%, var(--card))",
                    }}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <Pill size={14} className="shrink-0" style={{ color: "#EF4444" }} aria-hidden="true" />
                      <p className="min-w-0 flex-1 truncate text-sm font-semibold">{task.title}</p>
                    </div>
                    <p className="truncate text-xs" style={{ color: "var(--t3)" }}>
                      {task.notes?.trim() || `${Number(task.dur || task.duration_minutes || 30)} min`}
                    </p>
                    <div className="mt-1.5 flex gap-2">
                      <button
                        type="button"
                        disabled={task.isDone || task.isSkipped}
                        onClick={() => onComplete(task)}
                        className="h-7 rounded-full px-3 text-xs font-semibold disabled:opacity-50"
                        style={{ background: "rgba(16,185,129,.16)", color: "#10B981" }}
                      >
                        {task.isDone ? "Taken" : "Take"}
                      </button>
                      <button
                        type="button"
                        disabled={task.isDone || task.isSkipped}
                        onClick={() => onSkip(task)}
                        className="h-7 rounded-full px-3 text-xs disabled:opacity-50"
                        style={{ background: "var(--line)", color: "var(--t2)" }}
                      >
                        {task.isSkipped ? "Skipped" : "Skip"}
                      </button>
                    </div>
                  </Card>
                </div>
              );
            }
            const typeLabel = task.entry_type === "WORK_CALL" || task.type === "call"
              ? "Work Call"
              : task.entry_type === "APPOINTMENT" || task.type === "meeting" || task.code === "OM"
                ? "Meeting"
                : task.entry_type === "STUDY_PLAN" ? "Study Plan" : task.pr || "Task";
            const duration = Number(task.dur || task.duration_minutes || 30);
            const subtitle = [task.notes?.trim(), `${duration} min`].filter(Boolean).join(" · ");
            return (
              <div key={`task-${task.id}`} className="flex min-w-0 items-stretch gap-2">
                <TimelineGutter time={clockLabel(task.t)} accent={accent} />
                <Card
                  className="group flex min-h-[58px] min-w-0 flex-1 items-center gap-2"
                  style={{
                    padding: "9px 8px 9px 12px",
                    borderRadius: 12,
                    borderLeft: `3.5px solid ${accent}`,
                    background: `color-mix(in srgb, ${accent} 5%, var(--card))`,
                  }}
                >
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => onOpenTask(task)}
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <p className="truncate text-sm font-semibold" style={{ color: "var(--t1)" }}>{task.title}</p>
                      <span
                        className="shrink-0 rounded-full px-[7px] py-[2px] text-[11px] leading-none"
                        style={{ background: `color-mix(in srgb, ${accent} 14%, transparent)`, color: accent }}
                      >
                        {typeLabel}
                      </span>
                    </div>
                    <p className="truncate text-xs" style={{ color: "var(--t3)" }}>{subtitle}</p>
                  </button>
                  <button
                    type="button"
                    aria-label={`${task.isDone ? "Completed" : "Mark complete"}: ${task.title}`}
                    aria-pressed={!!task.isDone}
                    disabled={!!task.isDone}
                    onClick={() => onComplete(task)}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full disabled:cursor-default"
                  >
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-full border-2 transition-colors"
                      style={{
                        borderColor: accent,
                        color: task.isDone ? "#FFFFFF" : accent,
                        background: task.isDone ? accent : "transparent",
                      }}
                    >
                      <Check size={14} strokeWidth={2.5} className={task.isDone ? "" : "opacity-0 group-hover:opacity-100"} />
                    </span>
                  </button>
                </Card>
              </div>
            );
          }

          const slot = event.slot;
          return (
            <div key={`free-${slot.start_epoch}`} className="flex min-w-0 items-center gap-2">
              <TimelineGutter accent="var(--t3)" />
              <div
                className="flex min-h-9 min-w-0 flex-1 items-center justify-between gap-2 rounded-[10px] border border-dashed px-2.5 py-1.5"
                style={{ borderColor: "var(--line)", color: "var(--t2)" }}
              >
                <p className="min-w-0 truncate text-xs">
                  Free Slot: {epochLabel(slot.start_epoch)} – {epochLabel(slot.end_epoch)}
                </p>
                <button
                  type="button"
                  onClick={() => onAutoSchedule(slot)}
                  className="shrink-0 text-xs font-semibold"
                  style={{ color: "var(--blue)" }}
                >
                  + Auto-Schedule
                </button>
              </div>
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
              <button
                type="button"
                onClick={() => onAutoSchedule(task)}
                className="shrink-0 text-xs font-semibold"
                style={{ color: "var(--blue)" }}
              >
                Auto-Schedule
              </button>
            </Card>
          ))}
        </section>
      )}
    </div>
  );
};
