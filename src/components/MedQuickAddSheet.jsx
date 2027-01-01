import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { predictGhostMask, tokenizeQuickAdd } from "../lib/quickAddParser";

const MEALS = [
  { slot: "BREAKFAST", name: "Breakfast" },
  { slot: "LUNCH", name: "Lunch" },
  { slot: "DINNER", name: "Dinner" },
  { slot: "BEDTIME", name: "Bedtime" },
];

const CHIPS = [
  "after breakfast",
  "after lunch",
  "after dinner",
  "with breakfast",
  "before breakfast",
  "before lunch",
  "before dinner",
  "at bedtime",
];

const formatTime = (time) => {
  const [hour, minute] = time.split(":").map(Number);
  const period = hour >= 12 ? "PM" : "AM";
  return `${String(hour % 12 || 12).padStart(2, "0")}:${String(minute).padStart(2, "0")} ${period}`;
};

const mealName = (slot) => MEALS.find((meal) => meal.slot === slot)?.name || "Breakfast";

const replaceTrailingWord = (text, completion) => {
  const trimmed = text.trimEnd();
  if (trimmed.toLowerCase().endsWith(completion.toLowerCase())) return trimmed;
  const lastSpace = trimmed.lastIndexOf(" ");
  const lastWord = trimmed.slice(lastSpace + 1);
  const firstWord = completion.split(" ")[0];
  const base = lastWord && firstWord.startsWith(lastWord.toLowerCase())
    ? trimmed.slice(0, lastSpace + 1)
    : trimmed ? `${trimmed} ` : "";
  return `${base}${completion}`;
};

const cadenceFrom = (text) => {
  if (/\btwice\s+(?:a\s+)?day\b/i.test(text)) return "Twice daily";
  if (/\bweekly\b/i.test(text)) return "Weekly";
  if (/\bweekdays?\b/i.test(text)) return "Weekdays";
  if (/\bdaily\b|\bevery\s+day\b/i.test(text)) return "Daily";
  return "Daily";
};

const integerInput = (value) => value.replace(/\D/g, "");

export const MedQuickAddSheet = ({ open, theme = "dark", mealRoutines = [], onSave, onClose }) => {
  const [quickAddText, setQuickAddText] = useState("");
  const [cursor, setCursor] = useState(0);
  const [overrides, setOverrides] = useState({});
  const [expanded, setExpanded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  const light = theme === "light";
  const colors = light
    ? { page: "#FFFFFF", card: "#F8FAFC", border: "#E2E8F0", text: "#0F172A", muted: "#64748B", accent: "#0F5E78" }
    : { page: "#0B0F17", card: "#121826", border: "#1F2937", text: "#F8FAFC", muted: "#94A3B8", accent: "#2563EB" };

  useEffect(() => {
    if (!open) return;
    setQuickAddText("");
    setCursor(0);
    setOverrides({});
    setExpanded(false);
    setSaving(false);
    setError("");
  }, [open]);

  const parsed = useMemo(() => {
    const tokenized = tokenizeQuickAdd(quickAddText);
    const mealSlot = tokenized.tokens.meal?.meal_slot || "BREAKFAST";
    const mealRelation = tokenized.tokens.meal?.meal_relation || "WITH_MEAL";
    const routine = mealRoutines.find((meal) => meal.slot === mealSlot);
    const baseTime = routine?.baseTime || routine?.base_time || "08:00";
    const offset = Number(routine?.offset ?? routine?.default_offset_mins ?? 30);
    const direction = mealRelation === "BEFORE_MEAL" ? -1 : mealRelation === "AFTER_MEAL" ? 1 : 0;
    const [hour, minute] = baseTime.split(":").map(Number);
    const scheduled = ((hour * 60 + minute + direction * offset) % 1440 + 1440) % 1440;
    return {
      medicine_name: tokenized.tokens.medication?.medicine_name || tokenized.title,
      dose_amount: tokenized.tokens.medication?.dose_amount || "",
      meal_slot: mealSlot,
      meal_relation: mealRelation,
      calculated_time: `${String(Math.floor(scheduled / 60)).padStart(2, "0")}:${String(scheduled % 60).padStart(2, "0")}`,
      offset,
      stock: "30",
      refillThreshold: "5",
      frequency: cadenceFrom(quickAddText),
    };
  }, [quickAddText, mealRoutines]);
  const ghost = predictGhostMask(quickAddText, cursor);
  const prediction = ghost
    ? `${quickAddText.slice(0, cursor)}${ghost}${quickAddText.slice(cursor)}`
    : "";
  const suggestions = useMemo(() => {
    const word = quickAddText.trimEnd().split(/\s+/).pop()?.toLowerCase() || "";
    if (!word) return CHIPS;
    return [...CHIPS.filter((chip) => chip.startsWith(word)), ...CHIPS.filter((chip) => !chip.startsWith(word))];
  }, [quickAddText]);

  if (!open) return null;

  const effective = {
    title: overrides.title !== undefined ? overrides.title : parsed.medicine_name,
    dose: overrides.dose !== undefined ? overrides.dose : parsed.dose_amount,
    mealSlot: overrides.mealSlot !== undefined ? overrides.mealSlot : parsed.meal_slot,
    mealRelation: overrides.mealRelation !== undefined ? overrides.mealRelation : parsed.meal_relation,
    stock: overrides.stock !== undefined ? overrides.stock : parsed.stock,
    refillThreshold: overrides.refillThreshold !== undefined ? overrides.refillThreshold : parsed.refillThreshold,
  };
  const title = effective.title;
  const dose = effective.dose;
  const mealSlot = effective.mealSlot;
  const relation = effective.mealRelation;
  const routine = mealRoutines.find((meal) => meal.slot === mealSlot);
  const baseTime = routine?.baseTime || routine?.base_time || "08:00";
  const offset = Number(routine?.offset ?? routine?.default_offset_mins ?? 30);
  const direction = relation === "BEFORE_MEAL" ? -1 : relation === "AFTER_MEAL" ? 1 : 0;
  const [baseHour, baseMinute] = baseTime.split(":").map(Number);
  const totalMinutes = ((baseHour * 60 + baseMinute + direction * offset) % 1440 + 1440) % 1440;
  const calculatedTime = `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(totalMinutes % 60).padStart(2, "0")}`;
  const relationLabel = relation === "BEFORE_MEAL" ? "Before" : relation === "AFTER_MEAL" ? "After" : relation === "INDEPENDENT" ? "Independent" : "With";
  const timingSummary = relation === "INDEPENDENT"
    ? "Independent"
    : relation === "WITH_MEAL"
      ? "With Meal"
      : `${relationLabel} Meal (${offset} min)`;
  const frequency = parsed.frequency;

  const acceptPrediction = () => {
    if (!ghost) return;
    const next = `${quickAddText.slice(0, cursor)}${ghost}${quickAddText.slice(cursor)}`;
    setQuickAddText(next);
    setCursor(next.length);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(next.length, next.length);
    });
  };

  const acceptChip = (chip) => {
    const next = replaceTrailingWord(quickAddText, chip);
    setQuickAddText(next);
    setCursor(next.length);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(next.length, next.length);
    });
  };

  const setOverride = (key, value) => setOverrides((previous) => ({ ...previous, [key]: value }));

  const applyDoseUnit = (unit) => {
    const match = dose.trim().match(/^(\d+(?:\.\d+)?)\s*([a-z]+)?$/i);
    if (!match) {
      setOverride("dose", unit);
      return;
    }
    const amount = Number(match[1]);
    const selectedUnit = unit === "tablets"
      ? amount === 1 ? "tablet" : "tablets"
      : unit === "capsule"
        ? amount === 1 ? "capsule" : "capsules"
        : unit;
    const spaced = ["tablets", "tablet", "capsule", "capsules", "drops"].includes(selectedUnit);
    setOverride("dose", `${match[1]}${spaced ? " " : ""}${selectedUnit}`);
  };

  const handleSave = async () => {
    if (!title.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      const result = await onSave({
        name: effective.title.trim(),
        dose: effective.dose.trim(),
        mealSlot,
        relation: effective.mealRelation,
        frequency,
        currentStock: Math.max(0, Number.parseInt(effective.stock, 10) || 0),
        refillThreshold: Math.max(0, Number.parseInt(effective.refillThreshold, 10) || 0),
      });
      if (result !== false) onClose();
    } catch (saveError) {
      console.error(saveError);
      setError(saveError instanceof Error ? saveError.message : String(saveError));
    } finally {
      setSaving(false);
    }
  };

  const fieldStyle = {
    height: 38,
    minHeight: 38,
    width: "100%",
    marginTop: 4,
    padding: "0 10px",
    borderRadius: 9,
    border: `1px solid ${colors.border}`,
    background: colors.page,
    color: colors.text,
    fontSize: 13,
  };
  const rowStyle = { display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, lineHeight: 1.65 };

  return (
    <div
      className="zs-add-activity-overlay absolute inset-x-0 top-0 z-[30] flex items-end justify-center"
      style={{ bottom: "calc(var(--nh) + var(--sab))", background: "rgba(0,0,0,0.45)", boxSizing: "border-box" }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Medication Quick Add"
        className="zs-add-activity-sheet flex w-full min-w-0 max-w-full flex-col overflow-hidden rounded-t-[22px] border"
        style={{
          boxSizing: "border-box",
          width: "100%",
          maxWidth: "100%",
          maxHeight: "80%",
          background: colors.page,
          color: colors.text,
          border: `1px solid ${colors.border}`,
          boxShadow: "0 -14px 42px rgba(0,0,0,0.24)",
          padding: "8px 12px 10px",
        }}
      >
        <header className="flex shrink-0 items-center justify-between px-4" style={{ height: 56 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Quick Add</h2>
          <button
            type="button"
            aria-label="Close medication quick add"
            onClick={onClose}
            className="flex items-center justify-center rounded-full"
            style={{ width: 32, height: 32, minWidth: 32, minHeight: 32, padding: 0, background: colors.card, color: colors.muted }}
          >
            <X size={17} aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto pb-3">
          <div
            className="relative overflow-hidden"
            style={{
              height: 48,
              borderRadius: 12,
              border: `2px solid ${light ? "#0F5E78" : "#2563EB"}`,
              background: colors.card,
              boxShadow: light ? "0 4px 14px rgba(15,94,120,0.16)" : "0 4px 16px rgba(37,99,235,0.2)",
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
              style={{ padding: "0 12px", fontSize: 16, lineHeight: "44px", whiteSpace: "pre", fontFamily: "inherit" }}
            >
              {!quickAddText && <span style={{ color: colors.muted }}>Medicine, dose, timing...</span>}
              <span>{quickAddText.slice(0, cursor)}</span>
              <span style={{ color: "#94A3B8" }}>{ghost}</span>
              <span>{quickAddText.slice(cursor)}</span>
            </div>
            <input
              ref={inputRef}
              type="text"
              aria-label="Medication quick add input"
              autoComplete="off"
              value={quickAddText}
              onChange={(event) => {
                setQuickAddText(event.target.value);
                setCursor(event.target.selectionStart ?? event.target.value.length);
              }}
              onSelect={(event) => setCursor(event.currentTarget.selectionStart ?? quickAddText.length)}
              onKeyDown={(event) => {
                const atEnd = event.currentTarget.selectionStart === quickAddText.length
                  && event.currentTarget.selectionEnd === quickAddText.length;
                if (ghost && atEnd && (event.key === "Tab" || event.key === "ArrowRight")) {
                  event.preventDefault();
                  acceptPrediction();
                }
              }}
              placeholder="Medicine, dose, timing..."
              className="absolute inset-0 h-full w-full outline-none"
              style={{
                padding: "0 12px",
                border: 0,
                background: "transparent",
                color: "transparent",
                WebkitTextFillColor: "transparent",
                caretColor: colors.text,
                fontSize: 16,
                lineHeight: "44px",
                fontFamily: "inherit",
              }}
            />
          </div>
          {prediction && (
            <button
              type="button"
              onClick={acceptPrediction}
              className="mt-1 block w-full text-center"
              style={{ color: colors.muted, fontSize: 11.5 }}
            >
              Predicting: {prediction}
            </button>
          )}

          <div
            aria-label="Medication timing suggestions"
            className="[&::-webkit-scrollbar]:hidden"
            style={{ display: "flex", gap: 6, maxWidth: "100%", minWidth: 0, overflowX: "auto", padding: "4px 0", scrollbarWidth: "none", msOverflowStyle: "none" }}
          >
            {suggestions.map((chip) => (
              <button
                type="button"
                key={chip}
                onClick={() => acceptChip(chip)}
                className="shrink-0 rounded-full"
                style={{ height: 30, minHeight: 30, padding: "0 10px", border: `1px solid ${colors.border}`, background: colors.card, color: colors.text, fontSize: 11.5, whiteSpace: "nowrap" }}
              >
                {chip}
              </button>
            ))}
          </div>

          <section
            aria-label="Parsed Preview"
            className="rounded-[14px]"
            style={{ padding: "12px 14px", borderRadius: 14, background: light ? "#F8FAFC" : colors.card, border: `1px solid ${colors.border}` }}
          >
            <h3 style={{ margin: "0 0 8px", fontSize: 13.5, fontWeight: 700 }}>Parsed Preview</h3>
            <div style={{ display: "grid", gap: 5, fontSize: 12 }}>
              <div>💊 <strong>Medication:</strong> {title || "—"}</div>
              <div>⚖️ <strong>Dose:</strong> {dose || "—"}</div>
              <div>⏰ <strong>Time:</strong> {formatTime(calculatedTime)} ({relationLabel} {mealName(mealSlot)})</div>
              <div>🔁 <strong>Frequency:</strong> {frequency}</div>
              <div>📦 <strong>Pills Left:</strong> {effective.stock || "0"} · Refill threshold: {effective.refillThreshold || "0"}</div>
            </div>
          </section>

          <section
            className="mt-3 min-w-0 overflow-y-auto rounded-xl"
            style={{
              maxHeight: expanded ? "min(38vh, 320px)" : undefined,
              overflowY: expanded ? "auto" : "visible",
              border: `1px solid ${colors.border}`,
              background: colors.card,
            }}
          >
            <div className="flex justify-center pt-2" aria-hidden="true">
              <span style={{ width: 34, height: 3, borderRadius: 3, background: colors.border }} />
            </div>
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((value) => !value)}
              className="flex w-full items-center justify-between px-3 py-2 text-left"
              style={{ color: colors.text, fontSize: 13, fontWeight: 700 }}
            >
              Details (Adjust if needed)
              {expanded ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
            </button>
            {!expanded ? (
              <div className="grid grid-cols-2 gap-3 px-3 pb-3" style={{ color: colors.muted, fontSize: 11.5 }}>
                <div>
                  <div style={rowStyle}><span>Title:</span><strong style={{ color: colors.text }}>{title || "—"}</strong></div>
                  <div style={rowStyle}><span>Meal:</span><strong style={{ color: colors.text }}>{mealName(mealSlot)}</strong></div>
                  <div style={rowStyle}><span>Pills Left:</span><strong style={{ color: colors.text }}>{effective.stock || "0"} pills</strong></div>
                </div>
                <div>
                  <div style={rowStyle}><span>Dose:</span><strong style={{ color: colors.text }}>{dose || "—"}</strong></div>
                  <div style={rowStyle}><span>Timing:</span><strong style={{ color: colors.text }}>{timingSummary}</strong></div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 px-3 pb-3">
                <label style={{ color: colors.muted, fontSize: 11.5 }}>
                  Title
                  <input type="text" aria-label="Title" value={effective.title} onChange={(event) => setOverride("title", event.target.value)} style={fieldStyle} />
                </label>
                <label style={{ color: colors.muted, fontSize: 11.5 }}>
                  Dose
                  <input type="text" aria-label="Dose" value={effective.dose} onChange={(event) => setOverride("dose", event.target.value)} style={fieldStyle} />
                  <div className="mt-1 flex flex-wrap gap-1">
                    {["tablets", "mg", "ml", "capsule", "drops"].map((unit) => (
                      <button
                        type="button"
                        key={unit}
                        onClick={() => applyDoseUnit(unit)}
                        style={{
                          height: 26,
                          minHeight: 26,
                          padding: "0 8px",
                          borderRadius: 7,
                          border: `1px solid ${colors.border}`,
                          background: colors.card,
                          color: colors.muted,
                          fontSize: 11,
                        }}
                      >
                        {unit}
                      </button>
                    ))}
                  </div>
                </label>
                <label style={{ color: colors.muted, fontSize: 11.5 }}>
                  Meal
                  <select aria-label="Meal" value={effective.mealSlot} onChange={(event) => setOverride("mealSlot", event.target.value)} style={fieldStyle}>
                    {MEALS.map((meal) => <option key={meal.slot} value={meal.slot}>{meal.name}</option>)}
                  </select>
                </label>
                <label style={{ color: colors.muted, fontSize: 11.5 }}>
                  Timing
                  <select aria-label="Timing" value={effective.mealRelation} onChange={(event) => setOverride("mealRelation", event.target.value)} style={fieldStyle}>
                    <option value="BEFORE_MEAL">Before Meal</option>
                    <option value="AFTER_MEAL">After Meal</option>
                    <option value="WITH_MEAL">With Meal</option>
                    <option value="INDEPENDENT">Independent</option>
                  </select>
                </label>
                <label style={{ color: colors.muted, fontSize: 11.5 }}>
                  Pills Left
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label="Pills Left"
                    value={effective.stock}
                    onChange={(event) => setOverride("stock", integerInput(event.target.value))}
                    style={fieldStyle}
                  />
                </label>
                <label style={{ color: colors.muted, fontSize: 11.5 }}>
                  Remind to Refill at
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label="Remind to Refill at"
                    value={effective.refillThreshold}
                    onChange={(event) => setOverride("refillThreshold", integerInput(event.target.value))}
                    style={fieldStyle}
                  />
                </label>
              </div>
            )}
          </section>
          {error && <p role="alert" className="mt-2" style={{ color: "#EF4444", fontSize: 12 }}>{error}</p>}
        </div>

        <footer className="shrink-0 border-t px-4 pt-3" style={{ borderColor: colors.border, paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}>
          <button
            type="button"
            disabled={!title.trim() || saving}
            onClick={handleSave}
            className="w-full font-semibold disabled:opacity-50"
            style={{ height: 40, minHeight: 40, padding: "0 18px", borderRadius: 10, background: colors.accent, color: "#FFFFFF", fontSize: 13 }}
          >
            {saving ? "Saving..." : "Save to Schedule"}
          </button>
        </footer>
      </section>
    </div>
  );
};
