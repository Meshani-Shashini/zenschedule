import { Sheet } from "./Sheet";

export const DeleteSeriesSheet = ({ item, onClose, onDelete }) => item && (
  <Sheet title="Delete repeating item" onClose={onClose}>
    <p className="text-sm">{item.title}</p>
    <p className="text-xs" style={{ color: "var(--t2)" }}>Choose how much of this series to delete.</p>
    <div className="grid grid-cols-2 gap-2">
      <button onClick={() => onDelete(item, "one")} className="h-11 rounded-xl text-sm font-semibold" style={{ background: "var(--card)", color: "var(--t1)" }}>This one</button>
      <button onClick={() => onDelete(item, "future")} className="h-11 rounded-xl text-sm font-semibold" style={{ background: "var(--red)", color: "#fff" }}>This and all future</button>
    </div>
  </Sheet>
);
