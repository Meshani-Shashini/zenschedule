import { Sheet } from "./Sheet";

export const MissedRemindersSheet = ({ open, reminders, formatDate, formatTime, onClose }) => open && (
  <Sheet title="Missed reminders" onClose={onClose}>
    <p className="text-xs" style={{ color: "var(--t2)" }}>These reminders were due while ZenSchedule was closed. A browser trigger may also have delivered one; the app cannot confirm delivery.</p>
    {reminders.map((reminder) => (
      <div key={reminder.key} className="border-t pt-2" style={{ borderColor: "var(--line)" }}>
        <p className="text-sm font-semibold">{reminder.title}</p>
        <p className="text-xs" style={{ color: "var(--t2)" }}>{reminder.kind} {"\u00b7"} {formatDate(reminder.date, "DMY")} {formatTime(reminder.minutes)}</p>
      </div>
    ))}
  </Sheet>
);
