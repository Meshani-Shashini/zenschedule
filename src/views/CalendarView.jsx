import { useMemo, useState } from "react";
import { addDays } from "../lib/dates";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Empty } from "../components/Empty";
import { SegmentedControl } from "../components/SegmentedControl";
import { ChevronLeft, ChevronRight, Clock3, Pencil } from "lucide-react";

const monthStart = (date) => `${date.slice(0, 7)}-01`;
const dayLabel = (date) => new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric" });

export const CalendarView = ({ data, actions }) => {
  const { date, tasks } = data;
  const { formatTime, onSelectDate, onOpenTask, onReschedule } = actions;
  const [mode, setMode] = useState("month");
  const [selectedDate, setSelectedDate] = useState(date);
  const [visibleMonth, setVisibleMonth] = useState(monthStart(date));
  const taskMap = useMemo(() => tasks.reduce((map, task) => {
    if (task.date) (map[task.date] ||= []).push(task);
    return map;
  }, {}), [tasks]);
  const monthDate = new Date(`${visibleMonth}T00:00:00`);
  const daysInMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
  const firstOffset = (monthDate.getDay() + 6) % 7;
  const monthDays = Array.from({ length: daysInMonth }, (_, index) => addDays(visibleMonth, index));
  const weekStart = addDays(selectedDate, -((new Date(`${selectedDate}T00:00:00`).getDay() + 6) % 7));
  const weekDays = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const visibleDays = mode === "month" ? monthDays : weekDays;
  const monthTitle = monthDate.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const selectedTasks = (taskMap[selectedDate] || []).slice().sort((left, right) => (left.t ?? 1500) - (right.t ?? 1500));
  const movePeriod = (direction) => {
    const next = mode === "month"
      ? new Date(monthDate.getFullYear(), monthDate.getMonth() + direction, 1)
      : new Date(`${addDays(selectedDate, direction * 7)}T00:00:00`);
    const nextIso = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`;
    setVisibleMonth(nextIso);
    if (mode === "week") setSelectedDate(addDays(selectedDate, direction * 7));
  };
  const selectDate = (nextDate) => {
    setSelectedDate(nextDate);
    onSelectDate(nextDate);
  };

  return (
    <div className="space-y-4 pb-4">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Calendar</h2>
          <p className="text-xs" style={{ color: "var(--t2)" }}>{monthTitle}</p>
        </div>
        <SegmentedControl
          options={[{ value: "week", label: "Week" }, { value: "month", label: "Month" }]}
          value={mode}
          onChange={setMode}
          height={44}
        />
      </header>
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button type="button" aria-label="Previous period" onClick={() => movePeriod(-1)} className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: "var(--card)", color: "var(--t1)" }}><ChevronLeft size={20} /></button>
          <p className="text-sm font-semibold">{mode === "month" ? monthTitle : `${dayLabel(weekDays[0])} – ${dayLabel(weekDays[6])}`}</p>
          <button type="button" aria-label="Next period" onClick={() => movePeriod(1)} className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: "var(--card)", color: "var(--t1)" }}><ChevronRight size={20} /></button>
          <Button size="sm" variant="secondary" onClick={() => { setVisibleMonth(monthStart(date)); selectDate(date); }}>Today</Button>
        </div>
        {mode === "month" && <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold" style={{ color: "var(--t2)" }}>
          {["M", "T", "W", "T", "F", "S", "S"].map((weekday, index) => <span key={`${weekday}-${index}`}>{weekday}</span>)}
        </div>}
        <div className={`grid grid-cols-7 gap-1 ${mode === "week" ? "grid-rows-1" : ""}`}>
          {mode === "month" && Array.from({ length: firstOffset }, (_, index) => <span key={`blank-${index}`} />)}
          {visibleDays.map((day) => {
            const count = (taskMap[day] || []).length;
            const selected = day === selectedDate;
            const intensity = count === 0 ? 0 : count < 3 ? 1 : count < 6 ? 2 : 3;
            return (
              <button
                type="button"
                key={day}
                aria-label={`${day}, ${count} tasks`}
                aria-pressed={selected}
                onClick={() => selectDate(day)}
                className="flex min-h-11 flex-col items-center justify-center rounded-xl text-sm font-semibold"
                style={{
                  background: selected ? "var(--blue)" : intensity ? `color-mix(in srgb, var(--blue) ${intensity * 11}%, var(--card))` : "var(--card)",
                  color: selected ? "var(--on-blue)" : "var(--t1)",
                  boxShadow: day === date && !selected ? "inset 0 0 0 1px var(--blue)" : undefined,
                }}
              >
                {Number(day.slice(8))}
                {count > 0 && <span aria-hidden="true" className="mt-0.5 h-1 w-1 rounded-full" style={{ background: selected ? "var(--on-blue)" : "var(--blue)" }} />}
              </button>
            );
          })}
        </div>
        <p className="text-[11px]" style={{ color: "var(--t2)" }}>Busier days are shaded more deeply.</p>
      </Card>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{new Date(`${selectedDate}T00:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</h3>
        <Badge>{selectedTasks.length} items</Badge>
      </div>
      {!selectedTasks.length && <Empty>No scheduled items for this day.</Empty>}
      {selectedTasks.map((task) => (
        <Card key={task.id} className="flex items-center gap-2">
          <span className="w-14 shrink-0 text-xs tabular-nums font-semibold" style={{ color: "var(--blue)" }}>{task.t != null ? formatTime(task.t) : "Anytime"}</span>
          <button type="button" onClick={() => onOpenTask(task)} className="min-w-0 flex-1 text-left">
            <p className="truncate text-sm font-semibold">{task.title}</p>
            <p className="inline-flex items-center gap-1 text-xs" style={{ color: "var(--t2)" }}><Clock3 size={12} />{task.dur || 30} min</p>
          </button>
          <button type="button" aria-label={`Reschedule ${task.title}`} onClick={() => onReschedule(task)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" style={{ background: "var(--card)", color: "var(--blue)" }}><Pencil size={17} /></button>
        </Card>
      ))}
    </div>
  );
};
