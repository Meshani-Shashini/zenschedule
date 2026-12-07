import { useState } from "react";
import { Accordion } from "./Accordion";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { IconButton } from "./IconButton";
import { ListRow } from "./ListRow";
import { Check, ListChecks, Pencil, Plus, ShoppingCart, Trash2, X } from "./icons";
import { SegmentedControl } from "./SegmentedControl";
import { Sheet } from "./Sheet";
import { formatQty, isValidQty, SHOPPING_UNITS, sortShoppingItems } from "../lib/shopping";

export const ChecklistSheet = ({ open, checks, list, setList, input, setInput, onAdd, onToggle, onDelete, onEdit, onClearCompleted, onClose }) => {
  const [qty, setQty] = useState("1");
  const [unit, setUnit] = useState("pcs");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [editText, setEditText] = useState("");
  const [editQty, setEditQty] = useState("1");
  const [editUnit, setEditUnit] = useState("pcs");
  const [editError, setEditError] = useState("");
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
  const shoppingItems = list === "Groceries" ? sortShoppingItems(items) : [];
  const toBuy = shoppingItems.filter((item) => !item.done);
  const bought = shoppingItems.filter((item) => item.done);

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

  const submitShoppingItem = () => {
    if (!input.trim()) {
      setError("Enter an item name.");
      return;
    }
    if (!isValidQty(qty)) {
      setError("Quantity must be at least 0.01.");
      return;
    }
    if (onAdd({ text: input.trim(), qty: Number(qty), unit })) {
      setQty("1");
      setError("");
    }
  };

  const startEditing = (item) => {
    setEditing(item.id);
    setEditText(item.text);
    setEditQty(String(item.qty));
    setEditUnit(item.unit);
    setEditError("");
  };

  const saveEdit = (item) => {
    if (!editText.trim()) {
      setEditError("Enter an item name.");
      return;
    }
    if (!isValidQty(editQty)) {
      setEditError("Quantity must be at least 0.01.");
      return;
    }
    onEdit(item, { text: editText.trim(), qty: Number(editQty), unit: editUnit });
    setEditing(null);
  };

  const renderShoppingItem = (item) => {
    if (editing === item.id) {
      return (
        <div key={item.id} className="space-y-2 border-b py-2" style={{ borderColor: "var(--line)" }}>
          <input
            value={editText}
            maxLength={40}
            onChange={(event) => setEditText(event.target.value)}
            aria-label="Edit grocery name"
            className="w-full min-w-0 rounded-xl px-3 outline-none"
            style={{ height: 40, background: "var(--card)", border: "1px solid var(--line)", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
          />
          <div className="flex gap-2">
            <input
              type="number"
              inputMode="decimal"
              min="0.01"
              step="any"
              placeholder="Quantity"
              value={editQty}
              onChange={(event) => setEditQty(event.target.value)}
              aria-label="Edit quantity"
              className="w-24 rounded-xl px-3 outline-none"
              style={{ height: 36, background: "var(--card)", border: "1px solid var(--line)", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
            />
            <SegmentedControl
              options={SHOPPING_UNITS.map((value) => ({ value, label: value }))}
              value={editUnit}
              onChange={setEditUnit}
              height={36}
            />
          </div>
          {editError && <p role="alert" style={{ color: "var(--red)", fontSize: "var(--fs-xs)" }}>{editError}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setEditing(null)}>Cancel</Button>
            <Button size="sm" onClick={() => saveEdit(item)}>Save</Button>
          </div>
        </div>
      );
    }

    return (
      <div key={item.id} className="relative">
        <ListRow
          onClick={() => onToggle(item)}
          ariaPressed={item.done}
          className="zs-list-row--interactive"
          style={{ height: 48, minHeight: 48, paddingTop: 0, paddingBottom: 0, paddingRight: 88 }}
          leading={
            <span className="flex h-11 w-11 shrink-0 items-center justify-center" aria-hidden="true">
              <span
                className="flex h-6 w-6 items-center justify-center rounded-full"
                style={item.done
                  ? { background: "var(--blue)", color: "var(--on-blue)" }
                  : { border: "2px solid var(--t3)" }}
              >
                {item.done && <Check size={15} strokeWidth={2.5} />}
              </span>
            </span>
          }
          title={
            <span className="flex min-w-0 items-center gap-2" style={{ color: item.done ? "var(--t2)" : "var(--t1)", fontSize: "var(--fs-md)", fontWeight: 600, textDecoration: item.done ? "line-through" : "none" }}>
              <span className="min-w-0 flex-1 truncate">{item.text}</span>
              {item.done && <Badge tone="neutral">Bought</Badge>}
            </span>
          }
          subtitle={<span style={{ fontSize: "var(--fs-xs)" }}>{formatQty(item.qty, item.unit)}</span>}
          right={<span aria-hidden="true" style={{ width: 68 }} />}
        />
        <IconButton
          icon={Pencil}
          label={`Edit ${item.text}`}
          size={36}
          iconSize={16}
          className="absolute top-1/2 -translate-y-1/2"
          style={{ right: 40, color: "var(--t3)" }}
          onClick={() => startEditing(item)}
        />
        <IconButton
          icon={X}
          label={`Delete ${item.text}`}
          size={36}
          iconSize={20}
          className="absolute right-0 top-1/2 -translate-y-1/2"
          style={{ color: "var(--t3)" }}
          onClick={() => onDelete(item)}
        />
      </div>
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
      {list === "Groceries" ? (
        <div className="space-y-2">
          <div className="relative">
            <input
              value={input}
              maxLength={40}
              onChange={(event) => { setInput(event.target.value); setError(""); }}
              onKeyDown={(event) => { if (event.key === "Enter") submitShoppingItem(); }}
              placeholder="Add a grocery item"
              aria-label="Name"
              className="w-full min-w-0 rounded-xl px-3 pr-12 outline-none"
              style={{ height: 44, background: "var(--card)", border: "1px solid var(--line)", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
            />
            <IconButton
              icon={Plus}
              label="Add grocery"
              className="absolute right-0 top-0"
              onClick={submitShoppingItem}
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              inputMode="decimal"
              min="0.01"
              step="any"
              placeholder="Quantity"
              value={qty}
              onChange={(event) => { setQty(event.target.value); setError(""); }}
              aria-label="Quantity"
              className="w-28 shrink-0 rounded-xl px-3 outline-none"
              style={{ height: 36, background: "var(--card)", border: "1px solid var(--line)", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
            />
            <SegmentedControl
              options={SHOPPING_UNITS.map((value) => ({ value, label: value }))}
              value={unit}
              onChange={setUnit}
              height={36}
            />
          </div>
          {error && <p role="alert" style={{ color: "var(--red)", fontSize: "var(--fs-xs)" }}>{error}</p>}
        </div>
      ) : (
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
      )}

      {list === "Tasks" && activeGroups.length === 0 && (
        <div className="flex items-center justify-center gap-2 py-3" style={{ color: "var(--t3)", fontSize: "var(--fs-sm)" }}>
          <ListChecks aria-hidden="true" size={20} strokeWidth={1.75} />
          <span>{items.length === 0 ? "No items yet." : "All done. Nothing left to do."}</span>
        </div>
      )}
      {list === "Tasks" && activeGroups.map(renderItem)}

      {list === "Tasks" && completedGroups.length > 0 && (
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
      {list === "Groceries" && (
        <>
          <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)", fontWeight: 600 }}>
            To buy {toBuy.length} · Bought {bought.length}
          </p>
          {toBuy.length === 0 && (
            <div className="flex items-center justify-center gap-2 py-3" style={{ color: "var(--t3)", fontSize: "var(--fs-sm)" }}>
              <ListChecks aria-hidden="true" size={20} strokeWidth={1.75} />
              <span>{items.length === 0 ? "No items yet." : "Nothing left to buy."}</span>
            </div>
          )}
          {toBuy.map(renderShoppingItem)}
          {bought.length > 0 && (
            <Accordion title={`Bought (${bought.length})`} icon={Check}>
              {bought.map(renderShoppingItem)}
            </Accordion>
          )}
          {bought.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              icon={Trash2}
              className="w-full"
              onClick={() => onClearCompleted(bought)}
            >
              Clear bought
            </Button>
          )}
        </>
      )}
    </Sheet>
  );
};
