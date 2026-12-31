import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Mic } from "lucide-react";
import { predictGhostMask, tokenizeQuickAdd } from "../lib/quickAddParser";
import { Button } from "./Button";
import { Card } from "./Card";
import { Chip } from "./Chip";
import { Sheet } from "./Sheet";

const normalizeNumericInput = (value, decimal = false) => {
  const cleaned = String(value).replace(decimal ? /[^0-9.]/g : /\D/g, "");
  if (!decimal) return cleaned;
  const [whole, ...fraction] = cleaned.split(".");
  return fraction.length ? `${whole}.${fraction.join("")}` : whole;
};

const NumericField = ({ label, value, onChange, inputMode, decimal = false, ...props }) => {
  const inputRef = useRef(null);
  const [focused, setFocused] = useState(false);
  const [focusValue, setFocusValue] = useState(value);

  return (
    <label className="block min-w-0 space-y-1 text-xs" style={{ color: "var(--t2)" }}>
      {label}
      <input
        {...props}
        ref={inputRef}
        type="text"
        inputMode={inputMode}
        value={value}
        onFocus={() => {
          setFocusValue(value);
          setFocused(true);
        }}
        onBlur={() => setFocused(false)}
        onChange={(event) => onChange(normalizeNumericInput(event.target.value, decimal))}
        className="h-11 w-full rounded-xl border px-3 text-sm outline-none"
        style={{ borderColor: "var(--line)", background: "var(--card)", color: "var(--t1)" }}
      />
      {focused && (
        <span role="toolbar" aria-label={`${label} keyboard controls`} className="flex items-center justify-end gap-2">
          <button type="button" className="min-h-11 rounded-lg px-3" onMouseDown={(event) => event.preventDefault()} onClick={() => { onChange(focusValue); inputRef.current?.blur(); }}>Cancel</button>
          <button type="button" className="min-h-11 rounded-lg px-3 font-semibold" style={{ color: "var(--blue)" }} onMouseDown={(event) => event.preventDefault()} onClick={() => inputRef.current?.blur()}>Done</button>
        </span>
      )}
    </label>
  );
};

export const QuickAddSheet = ({
  open,
  text,
  setText,
  workHoursStart,
  workHoursEnd,
  onClose,
  onSave,
  onVoice,
}) => {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [cursor, setCursor] = useState(String(text || "").length);
  const [details, setDetails] = useState({
    duration: "30",
    amount: "",
    frequency: "7",
    pillsLeft: "30",
    phone: "",
    email: "",
  });
  const [durationEdited, setDurationEdited] = useState(false);
  const parsed = useMemo(
    () => tokenizeQuickAdd(text, { workHoursStart, workHoursEnd }),
    [text, workHoursStart, workHoursEnd],
  );
  useEffect(() => {
    if (!open) return;
    setDetails({ duration: "30", amount: "", frequency: "7", pillsLeft: "30", phone: "", email: "" });
    setDurationEdited(false);
    setDetailsOpen(false);
  }, [open]);
  const setDetail = (key, value) => {
    if (key === "duration") setDurationEdited(true);
    setDetails((current) => ({ ...current, [key]: value }));
  };
  const durationValue = durationEdited
    ? details.duration
    : String(parsed.tokens.duration?.minutes || details.duration);
  const previewTime = parsed.tokens.dateTime
    ? `${parsed.tokens.dateTime.date} · ${parsed.tokens.dateTime.time}`
    : parsed.tokens.meal
      ? `${parsed.tokens.meal.meal_relation.replace("_MEAL", "").toLowerCase()} ${parsed.tokens.meal.meal_slot.toLowerCase()}`
      : parsed.fallbackWindow
        ? `${parsed.fallbackWindow.date} · ${String(Math.floor(parsed.fallbackWindow.minutes / 60)).padStart(2, "0")}:${String(parsed.fallbackWindow.minutes % 60).padStart(2, "0")}`
        : "Unscheduled";
  const chips = ["before breakfast", "after breakfast", "after lunch", "after dinner", "with breakfast", "due Friday 5pm"];

  if (!open) return null;

  return (
    <Sheet
      title="Quick Add"
      dragHandle
      onClose={onClose}
      footer={(
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onSave({ text, parsed, details: { ...details, duration: durationValue } })} disabled={!text.trim()}>Done</Button>
        </div>
      )}
    >
      <div className="relative">
        {predictGhostMask(text, cursor) && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-3 top-3 overflow-hidden whitespace-pre text-sm">
            {text.slice(0, cursor)}
            <span style={{ color: "#94A3B8" }}>{predictGhostMask(text, cursor)}</span>
            {text.slice(cursor)}
          </span>
        )}
        <input
          autoFocus
          value={text}
          onSelect={(event) => setCursor(event.target.selectionStart)}
          onChange={(event) => { setText(event.target.value); setCursor(event.target.selectionStart); }}
          onKeyDown={(event) => { if (event.key === "Enter" && text.trim()) onSave({ text, parsed, details: { ...details, duration: durationValue } }); }}
          placeholder="Add a task, appointment, or medicine"
          aria-label="Quick Add"
          className="h-12 w-full rounded-xl border px-3 pr-12 text-sm outline-none"
          style={{ borderColor: "var(--line)", background: "var(--card)", color: predictGhostMask(text, cursor) ? "transparent" : "var(--t1)", caretColor: "var(--t1)" }}
        />
        <button type="button" onClick={onVoice} aria-label="Add by voice" className="absolute right-1 top-0.5 flex h-11 w-11 items-center justify-center rounded-lg" style={{ color: "var(--blue)" }}>
          <Mic size={19} />
        </button>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Quick Add suggestions">
        {chips.map((chip) => (
          <Chip key={chip} on={false} className="min-h-11" onClick={() => setText((current) => `${current.trim()} ${chip}`.trim())}>{chip}</Chip>
        ))}
      </div>
      <Card className="space-y-2" aria-live="polite">
        <p className="text-sm font-semibold">Preview</p>
        <p className="text-sm">{parsed.tokens.medication?.medicine_name || parsed.title || "New task"}</p>
        <div className="flex flex-wrap gap-2 text-xs" style={{ color: "var(--t2)" }}>
          {parsed.tokens.medication && <span>{parsed.tokens.medication.dose_amount}</span>}
          {details.amount && <span>Amount: {details.amount}</span>}
          {durationValue && <span>{durationValue} min</span>}
          <span>{previewTime}</span>
          <span>{details.frequency} days/week</span>
          {parsed.tokens.medication && <span>Pills Left: {details.pillsLeft}</span>}
        </div>
      </Card>
      <button type="button" className="flex min-h-11 w-full items-center justify-between rounded-xl px-3 text-sm font-semibold" aria-expanded={detailsOpen} onClick={() => setDetailsOpen((value) => !value)} style={{ background: "var(--card)", color: "var(--t1)" }}>
        Details (Adjust if needed)
        {detailsOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>
      {detailsOpen && (
        <div className="space-y-3 rounded-xl border p-3" style={{ borderColor: "var(--line)" }}>
          <div className="grid grid-cols-2 gap-3">
            <NumericField label="Duration (minutes)" inputMode="numeric" value={durationValue} onChange={(value) => setDetail("duration", value)} />
            <NumericField label="Amount" inputMode="decimal" decimal value={details.amount} onChange={(value) => setDetail("amount", value)} placeholder="0.00" />
            <NumericField label="Frequency (days/week)" inputMode="numeric" value={details.frequency} onChange={(value) => setDetail("frequency", value)} />
            <NumericField label="Pills Left" inputMode="numeric" value={details.pillsLeft} onChange={(value) => setDetail("pillsLeft", value)} />
          </div>
          <label className="block space-y-1 text-xs" style={{ color: "var(--t2)" }}>
            Reminder phone (optional)
            <input inputMode="tel" type="tel" value={details.phone} onChange={(event) => setDetail("phone", event.target.value.replace(/[^\d+(). -]/g, ""))} className="h-11 w-full rounded-xl border px-3 text-sm outline-none" style={{ borderColor: "var(--line)", background: "var(--card)", color: "var(--t1)" }} />
          </label>
          <label className="block space-y-1 text-xs" style={{ color: "var(--t2)" }}>
            Reminder email (optional)
            <input inputMode="email" type="email" value={details.email} onChange={(event) => setDetail("email", event.target.value.trim())} className="h-11 w-full rounded-xl border px-3 text-sm outline-none" style={{ borderColor: "var(--line)", background: "var(--card)", color: "var(--t1)" }} />
          </label>
        </div>
      )}
    </Sheet>
  );
};

export { normalizeNumericInput };
