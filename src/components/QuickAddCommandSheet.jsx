import { useEffect, useRef, useState } from "react";
import { Mic, X as ClearIcon } from "lucide-react";
import { addDays, isoOf } from "../lib/dates";
import { nextId } from "../lib/parse";
import { IconButton } from "./IconButton";
import { TimePicker } from "./PickerSheet";
import { X } from "./icons";

const SHORTCODES = [
  ["PT", "Personal task", "e.g. Dinner with friends", ["Plan weekend", "Call family", "Read a book", "Grocery shopping"]],
  ["PS", "Personal schedule", "e.g. Plan weekend trip", ["Dentist appointment", "Haircut", "Pick up groceries", "Call family"]],
  ["OT", "Official task", "e.g. Prepare project report", ["Review project plan", "Send weekly update", "Prepare presentation", "Follow up with client"]],
  ["OM", "Official meeting", "e.g. Team standup", ["Team standup", "Project review", "One-on-one", "Client meeting"]],
  ["HC", "Health & Care", "e.g. Metformin 500mg after breakfast", ["Take medication", "Doctor appointment", "Refill prescription", "Annual checkup"]],
  ["FN", "Fitness", "e.g. Morning run", ["Morning run", "Strength workout", "Yoga session", "Go for a walk"]],
  ["HM", "Home", "e.g. Clean the kitchen", ["Clean the kitchen", "Water plants", "Do laundry", "Take out trash"]],
  ["FI", "Finance", "e.g. Pay electricity bill", ["Pay electricity bill", "Review monthly budget", "Transfer savings", "Check account balance"]],
  ["MT", "Maintenance", "e.g. Service the car", ["Service the car", "Replace air filter", "Book appliance repair", "Check smoke alarms"]],
  ["EN", "Entertainment", "e.g. Movie night", ["Movie night", "Read a novel", "Visit the museum", "Listen to a podcast"]],
];

const PRIORITIES = ["Low", "Medium", "High", "Critical"];
const DURATIONS = [15, 30, 45, 60, 90, 120];
const pad = (value) => String(value).padStart(2, "0");
const formatTime = (minutes) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
const defaultSchedule = (date, today, now = new Date()) => {
  const total = now.getHours() * 60 + now.getMinutes();
  const next = Math.ceil((total + 1) / 30) * 30;
  return next >= 1440 && date === today
    ? { date: addDays(date, 1), time: 0 }
    : { date, time: next % 1440 };
};

const priorityStyle = (priority) => {
  if (priority === "High" || priority === "Critical") {
    return { background: "rgba(239,68,68,.16)", color: "#F87171" };
  }
  if (priority === "Medium") {
    return { background: "rgba(245,158,11,.16)", color: "#FBBF24" };
  }
  return { background: "rgba(148,163,184,.16)", color: "#94A3B8" };
};

export const QuickAddCommandSheet = ({
  open,
  existingTasks = [],
  selectedDate,
  todayDate = isoOf(new Date()),
  theme,
  onClose,
  onSave,
  onAutoSchedule,
  onVoice,
}) => {
  const [selectedCode, setSelectedCode] = useState("PT");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(selectedDate || todayDate);
  const [time, setTime] = useState(defaultSchedule(selectedDate || todayDate, todayDate).time);
  const [duration, setDuration] = useState(30);
  const [priority, setPriority] = useState("Medium");
  const [notes, setNotes] = useState("");
  const dateInputRef = useRef(null);
  const light = theme === "light";
  const activeCategory = SHORTCODES.find(([code]) => code === selectedCode);
  const autoId = nextId(selectedCode, existingTasks);
  const accent = light ? "#2563EB" : "#3B82F6";
  const nextDate = addDays(todayDate, 1);
  const dateText = date === todayDate ? "Today" : date === nextDate ? "Tomorrow" : date;
  const recentTitles = existingTasks
    .filter((task) => task.id?.startsWith(`${selectedCode}`) && task.title?.trim())
    .slice()
    .sort((left, right) => String(right.date || "").localeCompare(String(left.date || "")) || (right.t || 0) - (left.t || 0))
    .map((task) => task.title.trim());
  const suggestions = [...new Set([...recentTitles, ...activeCategory[3]])].slice(0, 4);

  useEffect(() => {
    if (!open) return;
    setSelectedCode("PT");
    setTitle("");
    const schedule = defaultSchedule(selectedDate || todayDate, todayDate);
    setDate(schedule.date);
    setTime(schedule.time);
    setDuration(30);
    setPriority("Medium");
    setNotes("");
  }, [open, selectedDate, todayDate]);

  if (!open) return null;

  const chooseDate = () => {
    const input = dateInputRef.current;
    if (!input) return;
    try {
      if (typeof input.showPicker === "function") input.showPicker();
      else input.click();
    } catch {
      input.click();
    }
  };

  const cycleDuration = () => {
    const index = DURATIONS.indexOf(duration);
    setDuration(DURATIONS[(index + 1) % DURATIONS.length]);
  };

  const cyclePriority = () => {
    const index = PRIORITIES.indexOf(priority);
    setPriority(PRIORITIES[(index + 1) % PRIORITIES.length]);
  };

  const scheduleAutomatically = () => {
    const slot = onAutoSchedule?.(date, duration);
    if (!slot) return;
    setDate(slot.date);
    setTime(slot.time);
  };

  const save = () => {
    if (!title.trim()) return;
    onSave({
      code: selectedCode,
      title: title.trim(),
      notes: notes.trim(),
      date,
      time,
      duration,
      priority,
      id: autoId,
    });
  };

  const background = light ? "#FFFFFF" : "#0F172A";
  const card = light ? "#F8FAFC" : "#1E293B";
  const inputStyle = {
    minWidth: 0,
    height: 46,
    background: card,
    color: light ? "#0F172A" : "#F8FAFC",
    border: `1px solid ${light ? "#CBD5E1" : "#334155"}`,
  };
  const pillBase = {
    minHeight: 36,
    borderRadius: 999,
    padding: "0 11px",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    whiteSpace: "nowrap",
    fontSize: 12,
    fontWeight: 600,
    border: 0,
  };

  return (
    <div className="zs-sheet-backdrop absolute inset-0 z-30 flex items-end" style={{ background: "#000A" }}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick Add"
        className="zs-sheet-panel flex w-full max-h-[85%] flex-col overflow-hidden rounded-t-3xl"
        style={{ background, border: `1px solid ${light ? "#E2E8F0" : "#334155"}` }}
      >
        <div className="glass sticky top-0 z-10 flex shrink-0 items-center gap-2 px-4 py-2">
          <h3 className="min-w-0 flex-1 text-base font-semibold">Quick Add</h3>
          <span
            aria-label={`Auto ID ${autoId}`}
            className="max-w-[42%] truncate rounded-full px-2.5 py-1 font-mono text-xs font-bold"
            style={{ background: "rgba(37,99,235,.16)", color: accent }}
          >
            {autoId}
          </span>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </div>

        <div
          className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3"
          style={{ paddingBottom: "calc(16px + env(safe-area-inset-bottom))" }}
        >
          <div
            aria-label="Shortcode categories"
            className="grid grid-cols-3 gap-2"
          >
            {SHORTCODES.map(([code, label]) => {
              const active = selectedCode === code;
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedCode(code)}
                  className="flex h-10 min-w-0 items-center gap-1.5 overflow-hidden rounded-xl border px-2.5 text-left"
                  style={{
                    background: active ? "rgba(37,99,235,.14)" : card,
                    borderColor: active ? "#2563EB" : "transparent",
                    color: light ? "#475569" : "#CBD5E1",
                  }}
                >
                  <strong className="shrink-0 font-mono text-xs" style={{ color: accent }}>=
                    {code}
                  </strong>
                  <span className="truncate text-[11px]">{label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border px-2" style={inputStyle}>
            <span
              aria-hidden="true"
              className="shrink-0 rounded-lg px-2 py-1 font-mono text-xs font-bold"
              style={{ background: "rgba(37,99,235,.16)", color: accent }}
            >
              ={selectedCode}
            </span>
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={activeCategory[2]}
              aria-label="Title"
              className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none"
              style={{ color: light ? "#0F172A" : "#F8FAFC", caretColor: accent }}
            />
            {title && (
              <button
                type="button"
                aria-label="Clear title"
                onClick={() => setTitle("")}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                style={{ color: "var(--t2)" }}
              >
                <ClearIcon size={17} />
              </button>
            )}
            <button
              type="button"
              aria-label="Add title by voice"
              onClick={() => onVoice?.(setTitle)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
              style={{ color: accent }}
            >
              <Mic size={18} />
            </button>
          </div>

          {!title.trim() && (
            <div className="flex gap-2 overflow-x-auto pb-0.5" aria-label="Title suggestions">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setTitle(suggestion)}
                  className="min-h-8 shrink-0 rounded-full px-3 text-xs font-medium"
                  style={{ background: card, color: light ? "#334155" : "#CBD5E1" }}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={chooseDate}
              aria-label={`Choose date, ${dateText}`}
              style={{ ...pillBase, background: "rgba(59,130,246,.16)", color: light ? "#1D4ED8" : "#60A5FA" }}
            >
              📅 {dateText}
            </button>
            <input
              ref={dateInputRef}
              type="date"
              value={date}
              onChange={(event) => event.target.value && setDate(event.target.value)}
              aria-label="Pick task date"
              tabIndex={-1}
              className="pointer-events-none absolute h-px w-px opacity-0"
            />
            <TimePicker
              label="Time"
              value={time}
              onChange={setTime}
              onAutoSchedule={scheduleAutomatically}
              triggerContent={<span>🕒 {formatTime(time)}</span>}
              triggerStyle={{
                ...pillBase,
                minHeight: 36,
                background: "rgba(99,102,241,.16)",
                color: light ? "#4338CA" : "#A5B4FC",
              }}
            />
            <button
              type="button"
              aria-label={`Duration ${duration} minutes, change`}
              onClick={cycleDuration}
              style={{ ...pillBase, background: "rgba(16,185,129,.16)", color: light ? "#047857" : "#34D399" }}
            >
              ⏱ {duration} min
            </button>
            <button
              type="button"
              aria-label={`Priority ${priority}, change`}
              onClick={cyclePriority}
              style={{ ...pillBase, ...priorityStyle(priority) }}
            >
              {priority} priority
            </button>
          </div>

          <input
            type="text"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="📝 Add notes (optional)..."
            aria-label="Notes (optional)"
            className="w-full rounded-xl border px-3 text-sm outline-none"
            style={{
              height: 40,
              background: card,
              color: light ? "#0F172A" : "#F8FAFC",
              borderColor: light ? "#CBD5E1" : "#334155",
            }}
          />

          <button
            type="button"
            disabled={!title.trim()}
            onClick={save}
            className="w-full rounded-xl text-sm font-semibold text-white disabled:opacity-40"
            style={{ height: 46, background: "#2563EB" }}
          >
            Add Task
          </button>
        </div>
      </div>
    </div>
  );
};

export { SHORTCODES };
