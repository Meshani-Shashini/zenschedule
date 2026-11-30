import { Chip } from "./Chip";
import { Empty } from "./Empty";
import { Sheet } from "./Sheet";

const LISTS = ["Tasks", "Groceries"];

export const ChecklistSheet = ({ open, checks, list, setList, input, setInput, onAdd, onToggle, onDelete, onClearCompleted, onClose }) => {
  if (!open) return null;

  const items = checks.filter((check) => check.list === list);
  const active = items.filter((check) => !check.done);
  const completed = items.filter((check) => check.done);

  return (
    <Sheet title="Daily checklist" onClose={onClose}>
      <div className="flex gap-2">
        {LISTS.map((value) => <Chip key={value} on={list === value} onClick={() => setList(value)}>{value === "Tasks" ? "\ud83d\udcdd Daily tasks" : "\ud83d\uded2 Groceries"}</Chip>)}
      </div>
      <div className="flex gap-2">
        <input value={input} maxLength={40} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") onAdd(); }} placeholder={list === "Tasks" ? "Add a task" : "Add a grocery item"} className="flex-1 min-w-0 rounded-xl px-3 py-2 text-sm outline-none" style={{ background: "var(--card)", color: "var(--t1)" }} />
        <button onClick={onAdd} className="rounded-xl px-3 py-2 text-sm font-semibold shrink-0" style={{ background: "var(--blue)", color: "#fff" }}>Add</button>
      </div>
      {active.length === 0 && <Empty>All done. Nothing left to do.</Empty>}
      {active.map((item) => (
        <div key={item.id} className="flex items-center gap-3">
          <button onClick={() => onToggle(item)} aria-label={"Mark " + item.text + " completed"} className="w-7 h-7 rounded-full border-2 shrink-0" style={{ borderColor: "var(--blue)" }} />
          <span className="flex-1 min-w-0 truncate text-sm">{item.text}</span>
          <button onClick={() => onDelete(item)} aria-label={"Delete " + item.text} className="text-xs px-1" style={{ color: "var(--t3)" }}>{"\u2715"}</button>
        </div>
      ))}
      {completed.length > 0 && <div className="space-y-2 pt-2 border-t" style={{ borderColor: "var(--line)" }}>
        <div className="flex justify-between items-center">
          <p className="text-xs font-bold uppercase" style={{ color: "var(--em)" }}>Completed ({completed.length})</p>
          <button onClick={() => onClearCompleted(completed)} className="text-xs underline" style={{ color: "var(--t2)" }}>Clear completed</button>
        </div>
        {completed.map((item) => (
          <div key={item.id} className="flex items-center gap-3">
            <button onClick={() => onToggle(item)} aria-label={"Mark " + item.text + " not completed"} className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-sm" style={{ background: "var(--em)", color: "#fff" }}>{"\u2713"}</button>
            <span className="flex-1 min-w-0 truncate text-sm line-through" style={{ color: "var(--t3)" }}>{item.text}</span>
            <button onClick={() => onDelete(item)} aria-label={"Delete " + item.text} className="text-xs px-1" style={{ color: "var(--t3)" }}>{"\u2715"}</button>
          </div>
        ))}
      </div>}
    </Sheet>
  );
};
