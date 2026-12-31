import { useMemo, useState } from "react";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Chip } from "../components/Chip";
import { Empty } from "../components/Empty";
import { parseShoppingInput } from "../lib/shopping";
import { Check, Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";

const categories = ["All", "Groceries", "Household", "Produce"];

export const ShoppingView = ({ data, actions }) => {
  const { items } = data;
  const { onAdd, onToggle, onQuantity, onDelete } = actions;
  const [input, setInput] = useState("");
  const [category, setCategory] = useState("All");
  const parsed = useMemo(() => parseShoppingInput(input), [input]);
  const filtered = items.filter((item) => category === "All" || item.category === category);
  const toBuy = filtered.filter((item) => !item.bought);
  const purchased = filtered.filter((item) => item.bought);

  const submit = () => {
    if (!parsed.name) return;
    onAdd(parsed);
    setInput("");
  };
  const renderItem = (item) => (
    <Card key={item.id} className="flex items-center gap-2">
      <button type="button" aria-label={`${item.bought ? "Move back to To Buy" : "Mark"} ${item.name} ${item.bought ? "" : "purchased"}`} aria-pressed={item.bought} onClick={() => onToggle(item)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2" style={{ borderColor: item.bought ? "var(--em)" : "var(--line)", background: item.bought ? "var(--em)" : "transparent", color: "#fff" }}>
        {item.bought && <Check size={18} />}
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold" style={{ textDecoration: item.bought ? "line-through" : undefined, color: item.bought ? "var(--t2)" : "var(--t1)" }}>{item.name}</p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <Badge tone="neutral">{item.category || "Groceries"}</Badge>
          {item.status_tag === "LOW_STOCK" && <Badge tone="warn">Low Stock</Badge>}
          {item.bought && <Badge tone="success">Purchased</Badge>}
        </div>
      </div>
      <div className="flex items-center gap-1">
        {!item.bought && <button type="button" aria-label={`Decrease ${item.name} quantity`} disabled={Number(item.qty) <= 1} onClick={() => onQuantity(item, Math.max(1, Number(item.qty) - 1))} className="flex h-11 w-11 items-center justify-center rounded-lg disabled:opacity-40" style={{ background: "var(--card)" }}><Minus size={16} /></button>}
        <span className="min-w-12 text-center text-xs tabular-nums">{item.qty} {item.unit}</span>
        {!item.bought && <button type="button" aria-label={`Increase ${item.name} quantity`} onClick={() => onQuantity(item, Number(item.qty) + 1)} className="flex h-11 w-11 items-center justify-center rounded-lg" style={{ background: "var(--card)" }}><Plus size={16} /></button>}
        <button type="button" aria-label={`Delete ${item.name}`} onClick={() => onDelete(item)} className="flex h-11 w-11 items-center justify-center rounded-lg" style={{ color: "var(--t3)" }}><Trash2 size={16} /></button>
      </div>
    </Card>
  );

  return (
    <div className="space-y-4 pb-4">
      <header className="flex items-center gap-3">
        <ShoppingCart size={22} style={{ color: "var(--blue)" }} aria-hidden="true" />
        <div>
          <h2 className="text-xl font-bold">Shopping List</h2>
          <p className="text-xs" style={{ color: "var(--t2)" }}>{toBuy.length} items to buy</p>
        </div>
      </header>
      <div className="flex gap-2">
        <input value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") submit(); }} placeholder="Milk 2L low stock" aria-label="Quick Add shopping item" className="h-12 min-w-0 flex-1 rounded-xl border px-3 text-sm outline-none" style={{ borderColor: "var(--line)", background: "var(--card)", color: "var(--t1)" }} />
        <Button className="min-h-12" aria-label="Add shopping item" disabled={!parsed.name} onClick={submit} icon={Plus}>Add</Button>
      </div>
      {input.trim() && <p className="text-xs" style={{ color: "var(--t2)" }}>Adding {parsed.name || "item"} · {parsed.qty} {parsed.unit} · {parsed.category}{parsed.statusTag === "LOW_STOCK" ? " · Low Stock" : ""}</p>}
      <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Shopping categories">
        {categories.map((value) => <Chip key={value} on={category === value} className="min-h-11" onClick={() => setCategory(value)}>{value}</Chip>)}
      </div>
      <section className="space-y-2" aria-labelledby="to-buy-heading">
        <h3 id="to-buy-heading" className="text-sm font-semibold">To Buy</h3>
        {toBuy.length ? toBuy.map(renderItem) : <Empty>Your list is clear.</Empty>}
      </section>
      <section className="space-y-2" aria-labelledby="purchased-heading">
        <h3 id="purchased-heading" className="text-sm font-semibold">Purchased Today</h3>
        {purchased.length ? purchased.map(renderItem) : <Empty>No items purchased today.</Empty>}
      </section>
    </div>
  );
};
