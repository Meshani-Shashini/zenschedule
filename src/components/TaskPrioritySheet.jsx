import { Sheet } from "./Sheet";

export const TaskPrioritySheet = ({ item, theme, priorityColors, priorityBackgrounds, onSelect, onClose }) => {
  if (!item) return null;

  const priority = item.pri || "Medium";
  return (
    <Sheet title="Set priority" onClose={onClose}>
      <p className="text-sm truncate">{item.title}</p>
      <div className="grid grid-cols-4 gap-2">
        {["Critical", "High", "Medium", "Low"].map((value) => <button
          key={value}
          onClick={() => onSelect(item.id, value)}
          aria-pressed={priority === value}
          className="rounded-xl py-3 text-sm font-bold"
          style={{
            background: priority === value ? priorityColors[value] : priorityBackgrounds[value],
            color: priority === value ? (value === "Medium" && theme !== "light" ? "#1F1300" : "#fff") : priorityColors[value],
          }}
        >{value}{priority === value ? " \u2713" : ""}</button>)}
      </div>
      <p className="text-xs" style={{ color: "var(--t2)" }}>Higher priority tasks appear first: Critical, High, Medium, then Low.</p>
    </Sheet>
  );
};
