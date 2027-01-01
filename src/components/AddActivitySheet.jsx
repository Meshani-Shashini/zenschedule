import { useEffect, useRef, useState } from "react";
import {
  Banknote,
  Briefcase,
  CalendarDays,
  ChevronRight,
  Dumbbell,
  Film,
  HeartPulse,
  Home,
  Mic,
  Plus,
  ShoppingBag,
  User,
  Wrench,
  X,
} from "lucide-react";
import { predictGhostMask, tokenizeQuickAdd } from "../lib/quickAddParser";

const ACTIVITY_TYPES = [
  { code: "PT", title: "Personal", subtitle: "Tasks, reminders & notes", color: "#2563EB", icon: User },
  { code: "PS", title: "Shopping", subtitle: "Lists, low stock & reorders", color: "#10B981", icon: ShoppingBag },
  { code: "OT", title: "Work", subtitle: "Projects, deadlines & calls", color: "#4F46E5", icon: Briefcase },
  { code: "OM", title: "Meeting", subtitle: "Agendas, calls & follow-ups", color: "#9333EA", icon: CalendarDays },
  { code: "HC", title: "Health", subtitle: "Medications, doses & doctor", color: "#EF4444", icon: HeartPulse },
  { code: "FN", title: "Fitness", subtitle: "Workouts, runs & routines", color: "#F97316", icon: Dumbbell },
  { code: "HM", title: "Home", subtitle: "Chores, household & pantry", color: "#F59E0B", icon: Home },
  { code: "FI", title: "Finance", subtitle: "Bills, income & credit card", color: "#16A34A", icon: Banknote },
  { code: "MT", title: "Maintenance", subtitle: "Repairs, car & renewals", color: "#0D9488", icon: Wrench },
  { code: "EN", title: "Fun", subtitle: "Outings, events & leisure", color: "#EC4899", icon: Film },
];

export const AddActivitySheet = ({
  open,
  theme = "dark",
  onSelect,
  onQuickDefaults = onSelect,
  onQuickAddText,
  onVoice,
  onClose,
}) => {
  const [text, setText] = useState("");
  const [cursor, setCursor] = useState(0);
  const holdTimer = useRef(null);
  const longPressed = useRef(false);
  const parsed = tokenizeQuickAdd(text);
  const ghost = predictGhostMask(text, cursor);
  const light = theme === "light";
  const oled = theme === "oled";

  useEffect(() => {
    if (open) {
      setText("");
      setCursor(0);
    } else if (holdTimer.current) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  }, [open]);

  useEffect(() => () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
  }, []);

  if (!open) return null;

  const palette = light
    ? {
      sheet: "#FFFFFF",
      border: "#E2E8F0",
      card: "#F8FAFC",
      input: "#F1F5F9",
      inputBorder: "#E2E8F0",
      handle: "#CBD5E1",
      primary: "#0F172A",
      secondary: "#64748B",
      chevron: "#94A3B8",
      shadow: "0 -6px 24px rgba(15, 23, 42, 0.08)",
      scrim: "rgba(15, 23, 42, 0.08)",
    }
    : {
      sheet: oled ? "#05070B" : "#0B0F17",
      border: "#1F2937",
      card: "#121826",
      input: "#121826",
      inputBorder: "#263042",
      handle: "#334155",
      primary: "#F8FAFC",
      secondary: "#94A3B8",
      chevron: "#64748B",
      shadow: "0 -8px 28px rgba(0, 0, 0, 0.55)",
      scrim: "rgba(0, 0, 0, 0.45)",
    };

  const clearHold = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };
  const beginHold = (code) => {
    clearHold();
    longPressed.current = false;
    holdTimer.current = setTimeout(() => {
      longPressed.current = true;
      onQuickDefaults?.(code);
    }, 550);
  };
  const chooseActivity = (code) => {
    if (longPressed.current) {
      longPressed.current = false;
      clearHold();
      return;
    }
    clearHold();
    onSelect?.(code);
  };
  const submitText = () => {
    if (text.trim()) onQuickAddText?.(text.trim());
  };

  return (
    <div
      className="zs-add-activity-overlay absolute inset-x-0 top-0 z-[30] flex items-end justify-center"
      style={{ bottom: "calc(var(--nh) + var(--sab))", background: palette.scrim }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="What would you like to add?"
        className="zs-add-activity-sheet w-full overflow-hidden rounded-t-[22px] border"
        style={{
          boxSizing: "border-box",
          height: text.trim() ? "auto" : "80%",
          maxHeight: "80%",
          display: "flex",
          flexDirection: "column",
          background: palette.sheet,
          borderColor: palette.border,
          boxShadow: palette.shadow,
          padding: "8px 12px 10px",
          color: palette.primary,
        }}
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-2 rounded-full"
          style={{ width: 38, height: 4, background: palette.handle }}
        />
        <header className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[18px] font-bold leading-tight">What would you like to add?</h2>
            <p className="truncate text-xs leading-4" style={{ color: palette.secondary }}>
              Select an activity type to open its corresponding planner
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
            style={{ background: palette.input, color: palette.secondary }}
          >
            <X size={17} />
          </button>
        </header>

        <div
          className="relative my-[10px] flex h-10 items-center gap-2 rounded-[10px] px-3"
          style={{ background: palette.input, border: `1px solid ${palette.inputBorder}` }}
        >
          <Plus aria-hidden="true" size={17} style={{ color: palette.secondary }} />
          <div className="relative min-w-0 flex-1">
            {ghost && (
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre text-sm">
                {text.slice(0, cursor)}
                <span style={{ color: palette.chevron }}>{ghost}</span>
                {text.slice(cursor)}
              </span>
            )}
            <input
              type="text"
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setCursor(event.target.selectionStart);
              }}
              onSelect={(event) => setCursor(event.target.selectionStart)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && text.trim()) {
                  event.preventDefault();
                  submitText();
                }
              }}
              aria-label="Quick add anything"
              placeholder="Type anything... e.g. 'Metformin 500mg after breakfast'"
              className="relative h-9 w-full min-w-0 bg-transparent text-sm outline-none"
              style={{ color: ghost ? "transparent" : palette.primary, caretColor: palette.primary }}
            />
          </div>
          <button
            type="button"
            aria-label="Add by voice"
            onClick={() => onVoice?.(setText)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{ color: palette.secondary }}
          >
            <Mic size={17} />
          </button>
        </div>

        {text.trim() ? (
          <div
            aria-live="polite"
            className="rounded-xl border px-3 py-2"
            style={{ background: palette.card, borderColor: palette.border }}
          >
            <p className="truncate text-sm font-semibold">{parsed.tokens.medication?.medicine_name || parsed.title || "New activity"}</p>
            <p className="mt-1 truncate text-xs" style={{ color: palette.secondary }}>
              {parsed.tokens.medication
                ? `${parsed.tokens.medication.dose_amount}${parsed.tokens.meal ? ` · ${parsed.tokens.meal.meal_relation.replaceAll("_", " ").toLowerCase()}` : ""}`
                : [
                  parsed.tokens.dateTime && `${parsed.tokens.dateTime.date} · ${parsed.tokens.dateTime.time}`,
                  parsed.tokens.duration && `${parsed.tokens.duration.minutes} min`,
                  parsed.scheduled ? "" : "Unscheduled",
                ].filter(Boolean).join(" · ")}
            </p>
            <button type="button" onClick={submitText} className="mt-1 text-xs font-semibold" style={{ color: "#2563EB" }}>
              Continue
            </button>
          </div>
        ) : (
          <div
            className="zs-add-activity-grid grid min-h-0 flex-1 grid-cols-2 gap-x-[10px] gap-y-2"
            style={{ gridTemplateRows: "repeat(5, minmax(0, 1fr))" }}
          >
            {ACTIVITY_TYPES.map((activity) => {
              const { code, title, subtitle, color, icon: ActivityIcon } = activity;
              return (
                <button
                  key={code}
                  type="button"
                  onPointerDown={() => beginHold(code)}
                  onPointerUp={clearHold}
                  onPointerLeave={clearHold}
                  onPointerCancel={clearHold}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    longPressed.current = true;
                    onQuickDefaults?.(code);
                  }}
                  onClick={() => chooseActivity(code)}
                  className="zs-add-activity-card flex min-w-0 items-center gap-2 rounded-xl border px-2 text-left"
                  style={{
                    minHeight: 64,
                    height: "100%",
                    background: palette.card,
                    borderColor: palette.border,
                    color: palette.primary,
                  }}
                >
                  <span
                    className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full"
                    style={{ background: color, color: "#FFFFFF" }}
                  >
                    <ActivityIcon aria-hidden="true" size={17} strokeWidth={2} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-bold leading-4">{title}</span>
                    <span
                      className="zs-add-activity-subtitle block text-[11px] leading-[13px]"
                      style={{
                        color: palette.secondary,
                        whiteSpace: "normal",
                      }}
                    >
                      {subtitle}
                    </span>
                  </span>
                  <ChevronRight aria-hidden="true" className="shrink-0" size={16} style={{ color: palette.chevron }} />
                </button>
              );
            })}
          </div>
        )}

        {!text.trim() && (
          <p className="mt-2 text-[11.5px] leading-4" style={{ color: palette.secondary }}>
            Tap any activity to open specialized forms. Press and hold for quick-add defaults.
          </p>
        )}
      </section>
      <style>{`
        @media (max-height: 760px) {
          .zs-add-activity-sheet { padding-top: 6px !important; padding-bottom: 6px !important; }
          .zs-add-activity-grid { row-gap: 6px !important; }
          .zs-add-activity-card { min-height: 48px !important; height: 100% !important; padding-inline: 7px !important; gap: 6px !important; }
          .zs-add-activity-card > span:first-child { width: 28px !important; height: 28px !important; }
          .zs-add-activity-card > span:first-child svg { width: 15px !important; height: 15px !important; }
          .zs-add-activity-card .zs-add-activity-subtitle { line-height: 12px !important; }
        }
      `}</style>
    </div>
  );
};

export { ACTIVITY_TYPES };
