import { Badge } from "./Badge";
import { Button } from "./Button";
import { IconButton } from "./IconButton";
import { ListRow } from "./ListRow";
import { Plus, Check, ListChecks, ShoppingCart, Trash2, X } from "./icons";
import { SegmentedControl } from "./SegmentedControl";
import { Sheet } from "./Sheet";

export const ChecklistSheet = ({ open, checks, list, setList, input, setInput, onAdd, onToggle, onDelete, onClearCompleted, onClose }) => {
  if (!open) return null;

  const items = checks.filter((check) => check.list === list);
  const completed = items.filter((check) => check.done);
  const groups = items.reduce((all, item) => {
    const key = JSON.stringify([item.text, item.done]);
    const group = all.find((entry) => entry.key === key);
    if (group) group.items.push(item);
    else all.push({ key, items: [item] });
    return all;
  }, []);
  const activeGroups = groups.filter((group) => !group.items[0].done);
  const completedGroups = groups.filter((group) => group.items[0].done);

  const renderItem = ({ items: groupItems }) => {
    const item = groupItems[0];
    return (
      <ListRow
        key={item.id}
        className="zs-list-row--dense"
        leading={
          <IconButton
            icon={item.done ? Check : undefined}
            label={item.done ? `Mark ${item.text} not completed` : `Mark ${item.text} completed`}
            size={24}
            iconSize={16}
            className="zs-checklist-toggle"
            aria-pressed={item.done}
            onClick={() => onToggle(item)}
          />
        }
        title={
          <span
            className="flex min-w-0 items-center gap-2"
            style={{
              color: item.done ? "var(--t2)" : "var(--t1)",
              fontSize: "var(--fs-md)",
              fontWeight: 600,
              textDecoration: item.done ? "line-through" : "none",
            }}
          >
            <span className="min-w-0 flex-1 truncate">{item.text}</span>
            {groupItems.length > 1 && <Badge>x{groupItems.length}</Badge>}
          </span>
        }
        right={
          <IconButton
            icon={X}
            label={`Delete ${item.text}`}
            size={20}
            iconSize={20}
            style={{ color: "var(--t3)" }}
            onClick={() => onDelete(item)}
          />
        }
      />
    );
  };

  return (
    <Sheet title="Daily checklist" onClose={onClose}>
      <SegmentedControl
        options={[
          { value: "Tasks", label: "Daily tasks", icon: ListChecks },
          { value: "Groceries", label: "Groceries", icon: ShoppingCart },
        ]}
        value={list}
        onChange={setList}
      />
      <div className="relative">
        <input
          value={input}
          maxLength={40}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") onAdd(); }}
          placeholder={list === "Tasks" ? "Add a task" : "Add a grocery item"}
          className="w-full min-w-0 rounded-xl px-3 pr-12 outline-none"
          style={{ height: 44, background: "var(--card)", border: "1px solid var(--line)", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
        />
        <IconButton
          icon={Plus}
          label={list === "Tasks" ? "Add task" : "Add grocery"}
          className="absolute right-0 top-0"
          onClick={onAdd}
        />
      </div>

      {activeGroups.length === 0 && (
        <div className="flex items-center justify-center gap-2 py-3" style={{ color: "var(--t3)", fontSize: "var(--fs-sm)" }}>
          <ListChecks aria-hidden="true" size={20} strokeWidth={1.75} />
          <span>{items.length === 0 ? "No items yet." : "All done. Nothing left to do."}</span>
        </div>
      )}
      {activeGroups.map(renderItem)}

      {completedGroups.length > 0 && (
        <>
          <p className="pt-2" style={{ color: "var(--t2)", fontSize: "var(--fs-xs)", fontWeight: 600 }}>
            Completed ({completed.length})
          </p>
          {completedGroups.map(renderItem)}
          <Button
            variant="ghost"
            size="sm"
            icon={Trash2}
            className="w-full"
            onClick={() => onClearCompleted(completed)}
          >
            Clear completed
          </Button>
        </>
      )}
    </Sheet>
  );
};
