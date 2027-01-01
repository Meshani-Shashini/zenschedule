import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Mic, Plus, Trash2 } from "lucide-react";
import { parseShoppingInput } from "../lib/shopping";

const UNIT_OPTIONS = ["pcs", "kg", "g", "L", "ml"];
const CATEGORIES = ["Groceries", "Household", "Produce"];
const EXPLICIT_UNIT_PATTERN = /\b\d+(?:\.\d+)?\s*(?:kg|g|l|ml|pk|packs?|pcs?|units?)\b/i;
const AUTO_UNIT_GROUPS = [
  [["milk", "water", "oil", "juice", "soap", "shampoo", "detergent", "sauce", "vinegar"], "L"],
  [["butter", "cheese", "coffee", "tea", "pepper", "spice", "garlic", "ginger"], "g"],
  [["rice", "sugar", "flour", "dhal", "lentil", "chicken", "beef", "fish", "potato", "onion", "tomato", "carrot"], "kg"],
];

export const normalizeShoppingQuantityInput = (value) => {
  const cleaned = String(value).replace(/[^\d.]/g, "");
  const firstDot = cleaned.indexOf(".");
  return firstDot < 0
    ? cleaned
    : cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, "");
};

const autoUnitFor = (value) => {
  const normalized = String(value || "").toLowerCase();
  return AUTO_UNIT_GROUPS.find(([keywords]) => keywords.some((keyword) =>
    new RegExp(`\\b${keyword}s?\\b`, "i").test(normalized),
  ))?.[1] || "pcs";
};

const categoryFor = (value) => {
  const parsed = parseShoppingInput(value);
  if (parsed.category !== "Groceries") return parsed.category;
  const name = parsed.name.toLowerCase();
  if (/\b(dish soap|soap|shampoo|detergent|tissue|cleaner|sponge|toilet paper)\b/.test(name)) {
    return "Household";
  }
  if (/\b(apple|banana|tomato|onion|potato|carrot|garlic|ginger|lettuce|cucumber|spinach|fruit|vegetable)\b/.test(name)) {
    return "Produce";
  }
  return "Groceries";
};

const normalizeSpokenUnits = (value) => String(value || "")
  .replace(/\b(kilograms?|kilos?)\b/gi, "kg")
  .replace(/\b(millilit(?:er|re)s?)\b/gi, "ml")
  .replace(/\b(liters?|litres?)\b/gi, "L")
  .replace(/\b(grams?)\b/gi, "g")
  .replace(/\b(pieces?)\b/gi, "pcs");

const quantityLabel = (quantity, unit) => {
  const amount = Number(quantity);
  const numeric = Number.isFinite(amount) ? String(amount).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "") : "1";
  const labels = { unit: amount === 1 ? "unit" : "units", pcs: "pieces", pack: amount === 1 ? "pack" : "packs" };
  return `${numeric} ${labels[unit] || unit || "unit"}`;
};

const itemTitleWithQuantity = (name, quantity, unit) => {
  const amount = String(Number(quantity)).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
  if (["kg", "g", "L", "ml"].includes(unit)) return `${name} (${amount}${unit})`;
  if (unit === "pcs") return `${name} (${amount} pcs)`;
  return `${name} (${quantityLabel(quantity, unit)})`;
};

const relativeTime = (timestamp, now) => {
  const elapsed = Math.max(0, now - Number(timestamp || now));
  if (elapsed < 60_000) return "just now";
  if (elapsed < 60 * 60_000) return `${Math.floor(elapsed / 60_000)}m ago`;
  if (elapsed < 24 * 60 * 60_000) return `${Math.floor(elapsed / (60 * 60_000))}h ago`;
  return `${Math.floor(elapsed / (24 * 60 * 60_000))}d ago`;
};

const categoryColors = (category, light) => {
  if (category === "Household") {
    return light
      ? { background: "#DBEAFE", color: "#1D4ED8" }
      : { background: "rgba(59,130,246,0.18)", color: "#60A5FA" };
  }
  if (category === "Produce") {
    return light
      ? { background: "#D1FAE5", color: "#047857" }
      : { background: "rgba(16,185,129,0.16)", color: "#34D399" };
  }
  return light
    ? { background: "#DCFCE7", color: "#15803D" }
    : { background: "rgba(16,185,129,0.16)", color: "#34D399" };
};

export const ShoppingView = ({ data, actions }) => {
  const { items = [], theme = "dark", syncStatus = "Local only", focusQuickAdd = 0 } = data;
  const { onAdd, onToggle, onQuantity, onDelete, onToast, onUpdateNote } = actions;
  const [inputText, setInputText] = useState("");
  const [qty, setQty] = useState("1");
  const [unit, setUnit] = useState("pcs");
  const [lowStock, setLowStock] = useState(false);
  const [note, setNote] = useState("");
  const [category, setCategory] = useState("Groceries");
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [purchaseFeedbackId, setPurchaseFeedbackId] = useState(null);
  const [listening, setListening] = useState(false);
  const [now, setNow] = useState(Date.now());
  const inputRef = useRef(null);
  const inputTextRef = useRef("");
  const noteRef = useRef("");
  const recognitionRef = useRef(null);
  const purchaseFeedbackTimerRef = useRef(null);
  const noteEditEndedRef = useRef(true);
  const unitManuallySelected = useRef(false);
  const categoryManuallySelected = useRef(false);
  const quantityManuallyEdited = useRef(false);
  const formRevisionRef = useRef(0);
  const parsed = useMemo(() => parseShoppingInput(inputText), [inputText]);
  const parsedQty = Number.parseFloat(String(qty).trim());
  const canAdd = inputText.trim().length > 0 && Number.isFinite(parsedQty) && parsedQty > 0;
  const light = theme === "light";
  const colors = light
    ? { page: "#F8FAFC", card: "#FFFFFF", border: "#E2E8F0", text: "#0F172A", muted: "#64748B", input: "#FFFFFF" }
    : { page: theme === "oled" ? "#05070B" : "#0B0F17", card: "#121826", border: "#1F2937", text: "#F8FAFC", muted: "#94A3B8", input: "#121826" };
  const pending = items.filter((item) => Number(item.is_purchased_today) !== 1 && !item.bought);
  const purchased = items.filter((item) => Number(item.is_purchased_today) === 1 || item.bought);

  useEffect(() => {
    if (focusQuickAdd) inputRef.current?.focus();
  }, [focusQuickAdd]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => () => {
    recognitionRef.current?.abort?.();
    window.clearTimeout(purchaseFeedbackTimerRef.current);
  }, []);

  const updateInput = (value) => {
    const next = String(value);
    const parsedInput = parseShoppingInput(next);
    formRevisionRef.current += 1;
    inputTextRef.current = next;
    setInputText(next);
    if (!categoryManuallySelected.current) setCategory(categoryFor(next));
    setLowStock(parsedInput.statusTag === "LOW_STOCK");
    if (EXPLICIT_UNIT_PATTERN.test(next)) {
      if (!quantityManuallyEdited.current) setQty(String(parsedInput.qty));
      if (!unitManuallySelected.current) setUnit(parsedInput.unit);
    } else {
      if (!quantityManuallyEdited.current) setQty("1");
      if (!unitManuallySelected.current) setUnit(autoUnitFor(next));
    }
  };

  const toggleVoiceInput = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      onToast?.("Voice input isn't supported in this browser.");
      return;
    }
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = navigator.language || "en-US";
      recognition.interimResults = false;
      recognition.continuous = false;
      recognition.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map((result) => result[0]?.transcript || "")
          .join(" ")
          .trim();
        if (transcript) updateInput(normalizeSpokenUnits(transcript));
        recognitionRef.current = null;
        setListening(false);
      };
      recognition.onerror = (event) => {
        if (event.error !== "aborted") onToast?.("Voice input didn't work. Please try again.");
        setListening(false);
      };
      recognition.onend = () => {
        recognitionRef.current = null;
        setListening(false);
      };
      recognitionRef.current = recognition;
      recognition.start();
      setListening(true);
    } catch (error) {
      recognitionRef.current = null;
      setListening(false);
      onToast?.(`Voice input couldn't start: ${error.message}`);
    }
  };

  const submit = async (event) => {
    event?.preventDefault();
    if (!canAdd || !parsed.name || typeof onAdd !== "function") return;
    const submittedInput = inputText;
    const submittedQty = qty;
    const submittedUnit = unit;
    const submittedLowStock = lowStock;
    const submittedNote = note;
    const submittedCategory = category;
    const submittedUnitManuallySelected = unitManuallySelected.current;
    const submittedCategoryManuallySelected = categoryManuallySelected.current;
    const submittedQuantityManuallyEdited = quantityManuallyEdited.current;
    const submittedRevision = formRevisionRef.current;
    const restoreIfUnused = () => {
      if (formRevisionRef.current !== submittedRevision) return;
      inputTextRef.current = submittedInput;
      noteRef.current = submittedNote;
      setInputText(submittedInput);
      setQty(submittedQty);
      setUnit(submittedUnit);
      setLowStock(submittedLowStock);
      setNote(submittedNote);
      setCategory(submittedCategory);
      unitManuallySelected.current = submittedUnitManuallySelected;
      categoryManuallySelected.current = submittedCategoryManuallySelected;
      quantityManuallyEdited.current = submittedQuantityManuallyEdited;
    };
    const entry = {
      ...parsed,
      qty: parsedQty,
      unit,
      category,
      notes: note.trim(),
      packCount: Number.isSafeInteger(parsedQty) ? parsedQty : 1,
      statusTag: lowStock ? "LOW_STOCK" : parsed.statusTag,
    };
    inputTextRef.current = "";
    noteRef.current = "";
    setInputText("");
    setQty("1");
    setUnit("pcs");
    setNote("");
    setCategory("Groceries");
    unitManuallySelected.current = false;
    categoryManuallySelected.current = false;
    quantityManuallyEdited.current = false;
    setLowStock(false);
    inputRef.current?.focus();

    try {
      const saved = await onAdd(entry);
      if (saved === false) restoreIfUnused();
    } catch (error) {
      restoreIfUnused();
      onToast?.(`Shopping item could not be saved: ${error.message}`);
    }
  };

  const handleToggleItem = (item) => {
    if (Number(item.is_purchased_today) !== 1 && !item.bought) {
      window.clearTimeout(purchaseFeedbackTimerRef.current);
      setPurchaseFeedbackId(item.id);
      purchaseFeedbackTimerRef.current = window.setTimeout(() => setPurchaseFeedbackId(null), 1800);
    }
    onToggle(item);
  };

  const saveItemNote = (item) => {
    if (noteEditEndedRef.current) return;
    noteEditEndedRef.current = true;
    const nextNote = noteDraft.trim();
    setEditingNoteId(null);
    setNoteDraft("");
    if (nextNote !== String(item.notes || "")) onUpdateNote?.(item, nextNote);
  };

  const surfaceStyle = {
    border: `1px solid ${colors.border}`,
    borderRadius: 14,
    background: colors.card,
  };
  const rowStyle = { padding: "12px 14px" };
  const checkboxStyle = (checked) => ({
    width: 20,
    height: 20,
    minWidth: 20,
    borderRadius: 6,
    border: `1.5px solid ${checked ? "#10B981" : colors.border}`,
    background: checked ? "#10B981" : "transparent",
    color: "#FFFFFF",
  });

  return (
    <div className="min-h-full" style={{ background: colors.page, color: colors.text, marginInline: "-16px", paddingBottom: 110 }}>
      <header className="mx-[10px] flex min-h-[52px] items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold">Shopping List</h2>
        </div>
        <span className="shrink-0 rounded-full px-2 py-1 text-[10px] font-medium" style={{ background: colors.card, border: `1px solid ${colors.border}`, color: colors.muted }}>
          {syncStatus}
        </span>
      </header>

      <form
        onSubmit={submit}
        className="mx-[10px] mb-[14px] mt-[10px] rounded-[14px] p-[10px]"
        style={{ border: `1px solid ${colors.border}`, background: colors.card }}
      >
        <div className="flex h-9 items-center gap-1.5">
          <input
            ref={inputRef}
            type="text"
            value={inputText}
            onChange={(event) => updateInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void submit(event);
            }}
            placeholder="Add item (e.g. Milk, Rice)..."
            aria-label="Quick Add shopping item"
            className="h-full min-w-0 flex-1 rounded-lg bg-transparent px-2 text-sm outline-none"
            style={{ color: colors.text }}
          />
          <button
            type="button"
            aria-label={listening ? "Stop voice input" : "Start voice input"}
            aria-pressed={listening}
            onClick={toggleVoiceInput}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
            style={{
              color: listening ? "#FFFFFF" : light ? "#2563EB" : "#93C5FD",
              background: listening ? "#2563EB" : "transparent",
              animation: listening ? "shoppingMicPulse 1s ease-in-out infinite" : "none",
            }}
          >
            <Mic size={18} />
          </button>
          <button
            type="submit"
            aria-label="Add shopping item"
            disabled={!canAdd}
            className="flex h-9 shrink-0 items-center justify-center rounded-[9px] px-[14px] text-sm font-bold text-white disabled:cursor-not-allowed"
            style={{ background: "#2563EB", opacity: canAdd ? 1 : 0.45, height: 36, padding: "0 14px", borderRadius: 9 }}
          >
            Add
          </button>
        </div>
        <div
          aria-label="Shopping quick add quantity and units"
          className="mt-2 flex w-full items-center gap-1 overflow-hidden"
          style={{ display: "flex", alignItems: "center", gap: 4, width: "100%", overflow: "hidden", marginTop: 8 }}
        >
          <label htmlFor="shopping-quantity" className="shrink-0 text-[11px] font-medium" style={{ color: colors.muted, fontSize: 11, flexShrink: 0 }}>Qty</label>
          <input
            id="shopping-quantity"
            type="text"
            inputMode="decimal"
            aria-label="Shopping quantity"
            value={qty}
            onChange={(event) => {
              formRevisionRef.current += 1;
              quantityManuallyEdited.current = true;
              setQty(normalizeShoppingQuantityInput(event.target.value));
            }}
            className="h-7 min-h-7 w-[38px] shrink-0 rounded-[6px] text-center text-xs tabular-nums outline-none"
            style={{ width: 38, height: 28, minHeight: 28, padding: "0 4px", textAlign: "center", fontSize: 12, borderRadius: 6, flexShrink: 0, border: `1px solid ${colors.border}`, background: colors.input, color: colors.text }}
          />
          {UNIT_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={unit === option}
              onClick={() => {
                formRevisionRef.current += 1;
                setUnit(option);
                unitManuallySelected.current = true;
              }}
              className="flex h-7 min-h-7 min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-[6px] px-[6px] text-[11px] font-medium"
              style={{
                height: 28,
                minHeight: 28,
                padding: "0 6px",
                fontSize: 11,
                fontWeight: 500,
                borderRadius: 6,
                whiteSpace: "nowrap",
                flex: "1 1 0",
                minWidth: 0,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                border: `1px solid ${unit === option ? "#2563EB" : colors.border}`,
                background: unit === option ? (light ? "#DBEAFE" : "rgba(37,99,235,0.2)") : colors.input,
                color: unit === option ? (light ? "#1D4ED8" : "#93C5FD") : colors.muted,
              }}
            >
              {option}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={lowStock}
            onClick={() => {
              formRevisionRef.current += 1;
              setLowStock((active) => !active);
            }}
            className="flex h-7 min-h-7 min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-[6px] px-[6px] text-[11px] font-medium"
            style={{
              height: 28,
              minHeight: 28,
              padding: "0 6px",
              fontSize: 11,
              fontWeight: 500,
              borderRadius: 6,
              whiteSpace: "nowrap",
              flex: "1 1 0",
              minWidth: 0,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              border: `1px solid ${lowStock ? "#F59E0B" : colors.border}`,
              background: lowStock ? (light ? "#FEF3C7" : "rgba(245,158,11,0.18)") : colors.input,
              color: lowStock ? (light ? "#B45309" : "#FBBF24") : colors.muted,
            }}
          >
            Low
          </button>
        </div>
        <div
          className="mt-1.5 flex items-center gap-1.5"
          style={{ marginTop: 6, display: "flex", alignItems: "center", gap: 6 }}
        >
          <input
            type="text"
            aria-label="Shopping item note"
            value={note}
            onChange={(event) => {
              formRevisionRef.current += 1;
              noteRef.current = event.target.value;
              setNote(event.target.value);
            }}
            placeholder="Add note (optional, e.g. Need by Friday)..."
            className="min-w-0 flex-1 text-xs outline-none"
            style={{
              flex: "1 1 0",
              height: 30,
              minHeight: 30,
              fontSize: 12,
              padding: "0 10px",
              borderRadius: 7,
              border: `1px solid ${colors.border}`,
              background: colors.input,
              color: colors.text,
            }}
          />
          <button
            type="button"
            aria-label={`Shopping category: ${category}. Click to change.`}
            onClick={() => {
              formRevisionRef.current += 1;
              categoryManuallySelected.current = true;
              setCategory((current) => CATEGORIES[(CATEGORIES.indexOf(current) + 1) % CATEGORIES.length]);
            }}
            className="shrink-0 whitespace-nowrap"
            style={{
              height: 30,
              minHeight: 30,
              padding: "0 10px",
              fontSize: 11.5,
              borderRadius: 7,
              border: `1px solid ${colors.border}`,
              background: categoryColors(category, light).background,
              color: categoryColors(category, light).color,
            }}
          >
            {category}
          </button>
        </div>
      </form>

      <section aria-labelledby="to-buy-heading">
        <header className="mx-[10px] flex items-center justify-between gap-2 px-3 pb-1.5">
          <div className="flex min-w-0 flex-col">
            <h3 id="to-buy-heading" className="text-[15px] font-bold leading-[1.2]">To Buy</h3>
            <span className="mt-0.5 text-[11px]" style={{ color: colors.muted }}>Active shopping list</span>
          </div>
          <span className="shrink-0 text-xs" style={{ color: colors.muted }}>
            {pending.length} item{pending.length === 1 ? "" : "s"} remaining
          </span>
        </header>
        <div className="mx-[10px] overflow-hidden" style={surfaceStyle}>
          {pending.length === 0 ? (
            <p className="px-3 py-4 text-sm" style={{ color: colors.muted }}>Your shopping list is clear.</p>
          ) : pending.map((item, index) => {
            const name = item.item_name || item.name;
            const quantity = item.current_quantity ?? item.qty ?? 1;
            const category = item.category || "Groceries";
            const packCount = Number.isSafeInteger(Number(item.pack_count))
              ? Number(item.pack_count)
              : Math.max(1, Math.round(Number(quantity) || 1));
            const itemNote = String(item.notes || "");
            return (
              <div
                key={item.id}
                data-shopping-item-row={item.id}
                className="flex items-center gap-2.5"
                style={{ ...rowStyle, borderTop: index ? `1px solid ${colors.border}` : "none" }}
              >
                <button
                  type="button"
                  aria-label={`Mark ${name} purchased`}
                  aria-pressed={false}
                  onClick={() => handleToggleItem(item)}
                  className="flex h-10 w-10 shrink-0 justify-center rounded-lg"
                  style={{ width: 40, height: 40, minWidth: 40, minHeight: 40, padding: 0, alignItems: "flex-start", alignSelf: "flex-start", color: colors.muted }}
                >
                  <span style={{ ...checkboxStyle(false), width: 20, height: 20, minWidth: 20, minHeight: 20, borderRadius: 6 }} />
                </button>
                <div className="min-w-0 flex-1" style={{ minWidth: 0 }}>
                  <p className="truncate font-bold" style={{ fontSize: 14.5, lineHeight: 1.25, margin: 0 }}>
                    {itemTitleWithQuantity(name, quantity, item.unit)}
                  </p>
                  <p className="mt-0.5 truncate text-xs" style={{ color: colors.muted, marginTop: 2, fontSize: 12 }}>
                    {quantityLabel(quantity, item.unit)} ·{" "}
                    {editingNoteId === item.id ? (
                      <input
                        autoFocus
                        type="text"
                        aria-label={`Note for ${name}`}
                        value={noteDraft}
                        onChange={(event) => setNoteDraft(event.target.value)}
                        onBlur={() => saveItemNote(item)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            saveItemNote(item);
                          } else if (event.key === "Escape") {
                            noteEditEndedRef.current = true;
                            setEditingNoteId(null);
                            setNoteDraft("");
                          }
                        }}
                        style={{
                          width: "min(100%, 220px)",
                          height: 24,
                          minHeight: 24,
                          padding: "0 6px",
                          border: `1px solid ${colors.border}`,
                          borderRadius: 5,
                          background: colors.input,
                          color: colors.text,
                          fontSize: 12,
                        }}
                      />
                    ) : (
                      <button
                        type="button"
                        aria-label={`${itemNote ? "Edit" : "Add"} note for ${name}`}
                        onClick={() => {
                          noteEditEndedRef.current = false;
                          setEditingNoteId(item.id);
                          setNoteDraft(itemNote);
                        }}
                        style={{ height: "auto", minHeight: 0, minWidth: 0, padding: 0, border: 0, background: "transparent", color: itemNote ? colors.muted : light ? "#64748B" : "#A0AEC0", fontSize: 12, textAlign: "left" }}
                      >
                        {itemNote || "+ Add note"}
                      </button>
                    )}
                  </p>
                  <div className="mt-[5px] flex flex-wrap gap-1.5" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                    {item.status_tag === "LOW_STOCK" && (
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ background: light ? "#FEF3C7" : "rgba(245,158,11,0.18)", color: light ? "#B45309" : "#FBBF24" }}>
                        Low Stock
                      </span>
                    )}
                    {item.status_tag === "IN_STOCK" && (
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{
                        background: light ? "#DCFCE7" : "rgba(16,185,129,0.18)",
                        color: light ? "#15803D" : "#34D399",
                      }}>
                        In Stock
                      </span>
                    )}
                    <span className="rounded-full px-2 py-0.5 text-[10px] font-medium" style={categoryColors(category, light)}>
                      {category}
                    </span>
                  </div>
                </div>
                <div className="flex h-7 min-h-7 shrink-0 items-center overflow-hidden rounded-lg" style={{ height: 28, minHeight: 28, borderRadius: 8, border: `1px solid ${colors.border}` }}>
                  <button
                    type="button"
                    aria-label={`Decrease ${name} quantity`}
                    disabled={packCount <= 1}
                    onClick={() => {
                      const step = ["g", "ml"].includes(item.unit) ? 50 : 1;
                      onQuantity(item, Math.max(1, packCount - step));
                    }}
                    className="flex h-7 w-7 items-center justify-center disabled:opacity-40"
                    style={{ width: 28, height: 28, minWidth: 28, minHeight: 28, padding: 0, color: colors.muted }}
                  >
                    <span aria-hidden="true">−</span>
                  </button>
                  <span className="min-w-6 text-center text-xs tabular-nums">{packCount}</span>
                  <button
                    type="button"
                    aria-label={`Increase ${name} quantity`}
                    onClick={() => {
                      const step = ["g", "ml"].includes(item.unit) ? 50 : 1;
                      onQuantity(item, packCount + step);
                    }}
                    className="flex h-7 w-7 items-center justify-center"
                    style={{ width: 28, height: 28, minWidth: 28, minHeight: 28, padding: 0, color: colors.muted }}
                  >
                    <Plus size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-1" aria-labelledby="purchased-heading">
        <header className="mx-[10px] flex items-center justify-between gap-2 px-3 pb-1.5 pt-4">
          <div className="flex min-w-0 flex-col">
            <h3 id="purchased-heading" className="whitespace-nowrap text-[15px] font-bold leading-[1.2]">Purchased Today</h3>
            <span className="mt-0.5 text-[11px]" style={{ color: colors.muted }}>Checked item</span>
          </div>
          <span className="shrink-0 text-xs" style={{ color: colors.muted }}>
            {purchased.length} item{purchased.length === 1 ? "" : "s"} completed
          </span>
        </header>
        <div className="mx-[10px] overflow-hidden" style={surfaceStyle}>
          {purchased.length === 0 ? (
            <p className="px-3 py-4 text-sm" style={{ color: colors.muted }}>No items purchased today.</p>
          ) : purchased.map((item, index) => {
            const name = item.item_name || item.name;
            const showPurchaseFeedback = purchaseFeedbackId === item.id;
            return (
              <div
                key={item.id}
                className="flex items-center gap-2.5"
                style={{
                  ...rowStyle,
                  position: "relative",
                  paddingBottom: showPurchaseFeedback ? 34 : 12,
                  borderTop: index ? `1px solid ${colors.border}` : "none",
                  background: showPurchaseFeedback ? (light ? "rgba(16,185,129,0.08)" : "rgba(16,185,129,0.12)") : "transparent",
                }}
              >
                <button
                  type="button"
                  aria-label={`Move ${name} back to To Buy`}
                  aria-pressed
                  onClick={() => handleToggleItem(item)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                  style={{ color: colors.muted }}
                >
                  <span className="flex items-center justify-center" style={{
                    ...checkboxStyle(true),
                    borderColor: colors.border,
                    background: light ? "#F1F5F9" : "#1F2937",
                    color: colors.muted,
                  }}>
                    <Check size={14} strokeWidth={3} />
                  </span>
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <p className="truncate text-sm font-semibold line-through" style={{ color: colors.muted }}>{name}</p>
                    <span className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{
                      background: light ? "#DCFCE7" : "rgba(16,185,129,0.18)",
                      color: light ? "#15803D" : "#34D399",
                    }}>
                      In Stock
                    </span>
                    {showPurchaseFeedback && (
                      <span className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{
                        background: light ? "#DCFCE7" : "rgba(16,185,129,0.18)",
                        color: light ? "#15803D" : "#34D399",
                      }}>
                        ✓ Purchased · Restocked
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11.5px]" style={{ color: colors.muted }}>
                    Restocked {relativeTime(item.purchased_at ?? item.purchasedAt, now)}
                  </p>
                  {showPurchaseFeedback && (
                    <span
                      role="status"
                      className="absolute bottom-1 left-[58px] rounded-md px-2 py-1 text-[10px]"
                      style={{
                        background: light ? "#ECFDF5" : "rgba(16,185,129,0.16)",
                        color: light ? "#047857" : "#34D399",
                        border: `1px solid ${light ? "#A7F3D0" : "rgba(16,185,129,0.3)"}`,
                      }}
                    >
                      Moved to Home Inventory · Tag updated to In Stock
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  aria-label={`Delete ${name}`}
                  onClick={() => onDelete(item)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                  style={{ color: colors.muted }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            );
          })}
        </div>
      </section>
      <style>{`
        @keyframes shoppingMicPulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(37,99,235,0.28); }
          50% { box-shadow: 0 0 0 6px rgba(37,99,235,0.08); }
        }
      `}</style>
    </div>
  );
};
