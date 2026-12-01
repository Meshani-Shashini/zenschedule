import { addDays } from "../lib/dates";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Empty } from "./Empty";
import { IconButton } from "./IconButton";
import { ListRow } from "./ListRow";
import { SegmentedControl } from "./SegmentedControl";
import { Sheet } from "./Sheet";
import { Bell, CheckCircle2, Circle, Trash2 } from "./icons";

export const HistorySheet = ({ open, tasks, done, notifications, today, formatTime, formatDate, filter, setFilter, onDelete, onClose }) => {
  if (!open) return null;

  const yesterday = addDays(today, -1);
  const items = [
    ...tasks.filter((task) => task.date && task.date < today).map((task) => ({
      key: "t" + task.id,
      kind: "task",
      type: "task",
      id: task.id,
      date: task.date,
      text: task.title,
      completed: !!done[task.id],
      sub: (done[task.id] ? "Completed" : "Not completed") +
        (task.t != null ? " · " + formatTime(task.t) : ""),
    })),
    ...notifications.map((notification) => ({
      key: "n" + notification.id,
      kind: "alert",
      type: "alert:" + notification.kind,
      id: notification.id,
      date: notification.d,
      text: notification.title,
      sub: notification.kind + " reminder · " + notification.at,
    })),
  ];
  const shown = filter === "y" ? items.filter((item) => item.date === yesterday) : items.filter((item) => item.date < today);
  const groups = shown.reduce((all, item) => {
    const key = JSON.stringify([item.type, item.text]);
    const group = all.find((entry) => entry.key === key);
    if (group) group.items.push(item);
    else all.push({ key, items: [item] });
    return all;
  }, []).map((group) => {
    const latest = group.items.reduce((current, item) => item.date > current.date ? item : current, group.items[0]);
    return { ...group, item: latest, date: latest.date };
  });
  const dates = [...new Set(groups.map((group) => group.date))].sort().reverse();

  return (
    <Sheet title="History & Notifications" onClose={onClose}>
      <SegmentedControl
        options={[
          { value: "y", label: "Yesterday" },
          { value: "a", label: "Earlier" },
        ]}
        value={filter}
        onChange={setFilter}
      />
      {groups.length === 0 && <Empty>{filter === "y" ? "Nothing from yesterday." : "No earlier history."}</Empty>}
      {dates.map((date) => (
        <div key={date}>
          <p className="pb-1" style={{ color: "var(--t2)", fontSize: "var(--fs-xs)", fontWeight: 600 }}>
            {date === yesterday ? "Yesterday · " + formatDate(date, "DMY") : formatDate(date, "DMY")}
          </p>
          {groups.filter((group) => group.date === date).map(({ items: groupItems, item }) => {
            const Icon = item.kind === "alert" ? Bell : item.completed ? CheckCircle2 : Circle;
            const iconColor = item.kind === "alert" ? "var(--t2)" : item.completed ? "var(--em)" : "var(--t2)";
            return (
              <ListRow
                key={groupItems[0].key}
                leading={<Icon aria-hidden="true" size={20} strokeWidth={1.75} style={{ color: iconColor }} />}
                title={
                  <span className="font-semibold">
                    {item.text} {groupItems.length > 1 && <Badge>x{groupItems.length}</Badge>}
                  </span>
                }
                subtitle={<span style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>{item.sub}</span>}
                right={
                  <IconButton
                    icon={Trash2}
                    label={`Delete ${item.text}`}
                    size={20}
                    iconSize={20}
                    style={{ color: "var(--red)" }}
                    onClick={() => onDelete(groupItems)}
                  />
                }
              />
            );
          })}
        </div>
      ))}
      {filter === "y" && shown.length > 0 && (
        <Button
          variant="ghost"
          className="w-full"
          onClick={() => onDelete(shown)}
        >
          <span className="flex items-center justify-center gap-2" style={{ width: "100%", color: "var(--red)" }}>
            <Trash2 aria-hidden="true" size={20} strokeWidth={1.75} />
            <span>Clear all yesterday&apos;s items ({shown.length})</span>
          </span>
        </Button>
      )}
    </Sheet>
  );
};
