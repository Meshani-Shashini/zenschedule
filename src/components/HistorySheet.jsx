import { addDays } from "../lib/dates";
import { Chip } from "./Chip";
import { Empty } from "./Empty";
import { Sheet } from "./Sheet";

export const HistorySheet = ({ open, tasks, done, notifications, today, formatTime, formatDate, filter, setFilter, onDelete, onClose }) => {
  if (!open) return null;

  const yesterday = addDays(today, -1);
  const items = [
    ...tasks.filter((task) => task.date && task.date < today).map((task) => ({
      key: "t" + task.id,
      kind: "task",
      id: task.id,
      date: task.date,
      text: task.title,
      completed: !!done[task.id],
      sub: (done[task.id] ? "Completed " + formatDate(done[task.id], "DMY") : "Not completed") +
        (task.t != null ? " \u00b7 " + formatTime(task.t) : ""),
    })),
    ...notifications.map((notification) => ({
      key: "n" + notification.id,
      kind: "alert",
      id: notification.id,
      date: notification.d,
      text: notification.title,
      sub: notification.kind + " reminder \u00b7 " + notification.at,
    })),
  ];
  const shown = filter === "y" ? items.filter((item) => item.date === yesterday) : items.filter((item) => item.date < today);
  const dates = [...new Set(shown.map((item) => item.date))].sort().reverse();

  return (
    <Sheet title="History & Notifications" onClose={onClose}>
      <div className="flex gap-2">
        <Chip on={filter === "y"} onClick={() => setFilter("y")}>Yesterday</Chip>
        <Chip on={filter === "a"} onClick={() => setFilter("a")}>All earlier dates</Chip>
      </div>
      {shown.length === 0 && <Empty>{filter === "y" ? "Nothing from yesterday." : "No earlier history."}</Empty>}
      {dates.map((date) => (
        <div key={date} className="space-y-2">
          <p className="text-xs font-bold uppercase" style={{ color: "var(--blue)" }}>{date === yesterday ? "Yesterday \u00b7 " + formatDate(date, "DMY") : formatDate(date, "DMY")}</p>
          {shown.filter((item) => item.date === date).map((item) => (
            <div key={item.key} className="flex items-center gap-2 border-t pt-2" style={{ borderColor: "var(--line)" }}>
              <span aria-hidden>{item.kind === "task" ? (item.completed ? "\u2705" : "\u2b1c") : "\ud83d\udd14"}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm truncate">{item.text}</p>
                <p className="text-xs" style={{ color: "var(--t2)" }}>{item.sub}</p>
              </div>
              <button onClick={() => onDelete([item])} aria-label={"Delete " + item.text} className="text-sm px-2" style={{ color: "var(--red)" }}>{"\ud83d\uddd1"}</button>
            </div>
          ))}
        </div>
      ))}
      {filter === "y" && shown.length > 0 && <button onClick={() => onDelete(shown)} className="w-full rounded-xl py-3 text-sm font-semibold" style={{ background: "var(--red)", color: "#fff" }}>Clear all yesterday's items ({shown.length})</button>}
    </Sheet>
  );
};
