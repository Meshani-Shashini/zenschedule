import { useEffect, useState } from "react";
import { Coffee, Moon, Pencil, Pill, Plus, Settings, Sun, Sunset } from "lucide-react";
import { MedQuickAddSheet } from "../components/MedQuickAddSheet";

const MEALS = [
  { slot: "BREAKFAST", name: "Breakfast", Icon: Coffee, color: "#EF4444" },
  { slot: "LUNCH", name: "Lunch", Icon: Sun, color: "#F59E0B" },
  { slot: "DINNER", name: "Dinner", Icon: Sunset, color: "#0D9488" },
  { slot: "BEDTIME", name: "Bedtime", Icon: Moon, color: "#6366F1" },
];

const formatTime = (time) => {
  const raw = String(time || "");
  const formatted = raw.match(/^(\d{1,2}):(\d{2})\s*([AP]M)$/i);
  if (formatted) return `${formatted[1].padStart(2, "0")}:${formatted[2]} ${formatted[3].toUpperCase()}`;
  const clock = raw.match(/^(\d{1,2}):(\d{2})$/);
  if (!clock) return raw || "--:--";
  const hour = Number(clock[1]);
  const period = hour >= 12 ? "PM" : "AM";
  return `${String(hour % 12 || 12).padStart(2, "0")}:${clock[2]} ${period}`;
};

const mealRelation = (medicine) => {
  if (medicine.relation === "INDEPENDENT") return "Independent";
  const offset = Number(medicine.off) || 0;
  const relation = offset < 0 ? "before" : offset > 0 ? "after" : "with";
  return `${Math.abs(offset)} min ${relation} ${medicine.meal || "meal"}`;
};

export const MedsHub = ({ data, actions }) => {
  const {
    mealRoutines = [],
    medications = [],
    adherence = [],
    dailyProgress = { taken: 0, total: 0, skipped: 0 },
    syncStatus = "Local only · Back up via iCloud",
    theme = "dark",
  } = data;
  const { onSaveMeal, onSaveQuickMedication, onEditMedication, onTake, onSkip } = actions;
  const [editingSlot, setEditingSlot] = useState(null);
  const [editTime, setEditTime] = useState("");
  const [editOffset, setEditOffset] = useState("30");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const light = theme === "light";
  const colors = light
    ? { page: "#F8FAFC", card: "#FFFFFF", border: "#E2E8F0", text: "#0F172A", muted: "#64748B", strip: "#E6F4F1" }
    : { page: theme === "oled" ? "#05070B" : "#0B0F17", card: "#121826", border: "#1F2937", text: "#F8FAFC", muted: "#94A3B8", strip: "rgba(13,148,136,0.12)" };
  const surface = { background: colors.card, border: `1px solid ${colors.border}` };
  const progressTotal = Math.max(0, Number(dailyProgress.total) || 0);
  const progressTaken = Math.min(progressTotal, Math.max(0, Number(dailyProgress.taken) || 0));
  const progressSkipped = Math.min(progressTotal - progressTaken, Math.max(0, Number(dailyProgress.skipped) || 0));
  const remaining = Math.max(0, progressTotal - progressTaken - progressSkipped);
  const nextDose = medications
    .filter((medicine) => medicine.dueToday !== false && !medicine.taken && !medicine.skipped)
    .sort((left, right) => (left.at ?? 0) - (right.at ?? 0))[0];
  const progressPct = progressTotal ? Math.round((progressTaken / progressTotal) * 100) : 0;

  useEffect(() => {
    if (!confirmation) return undefined;
    const timeout = window.setTimeout(() => setConfirmation(""), 2500);
    return () => window.clearTimeout(timeout);
  }, [confirmation]);

  const beginEdit = (meal) => {
    setEditingSlot(meal.slot);
    setEditTime(meal.baseTime || "08:00");
    setEditOffset(String(meal.offset ?? 0));
    setError("");
    setConfirmation("");
  };
  const openMealEditor = () => {
    if (mealRoutines[0]) beginEdit(mealRoutines[0]);
  };
  const handleSaveMeal = async () => {
    const offset = Number(editOffset);
    if (!editTime || !Number.isInteger(offset) || offset < 0 || offset > 1440) return;
    setSaving(true);
    setError("");
    try {
      const saved = await onSaveMeal(editingSlot, editTime, offset);
      if (saved !== false) {
        const name = MEALS.find((meal) => meal.slot === editingSlot)?.name || editingSlot;
        setConfirmation(`Updated ${name} to ${formatTime(editTime)}`);
        setEditingSlot(null);
      }
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };
  const handleSaveQuickMedication = async (medication) => {
    const saved = await onSaveQuickMedication(medication);
    if (saved !== false) {
      setQuickAddOpen(false);
      setConfirmation(`Added ${medication.name} to schedule`);
    }
    return saved;
  };

  return (
    <div
      className="min-h-full"
      style={{ marginInline: "-16px", paddingBottom: 110, background: colors.page, color: colors.text }}
    >
      <header className="flex items-center justify-between" style={{ padding: "12px 12px 8px" }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>Meds &amp; Meals</h2>
        <button
          type="button"
          aria-label="Meal Times"
          onClick={openMealEditor}
          className="flex items-center gap-1.5 rounded-lg"
          style={{ height: 30, minHeight: 30, padding: "0 10px", borderRadius: 8, border: `1px solid ${colors.border}`, background: colors.card, color: colors.text, fontSize: 12 }}
        >
          <Settings size={13} aria-hidden="true" />
          Meal Times
        </button>
      </header>

      <div
        role="status"
        className="mx-[10px] rounded-lg"
        style={{ padding: "7px 12px", fontSize: 11.5, textAlign: "center", color: colors.muted, background: colors.strip }}
      >
        {syncStatus}
      </div>

      <section aria-labelledby="meal-times-heading" className="mt-3">
        <div className="px-3">
          <h3 id="meal-times-heading" style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>My Meal Times</h3>
          <p style={{ margin: "2px 0 0", color: colors.muted, fontSize: 11.5 }}>Daily Meal Schedule</p>
        </div>
        <div
          className="grid"
          style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 7, margin: "8px 10px" }}
        >
          {MEALS.map(({ slot, name, Icon, color }) => {
            const meal = mealRoutines.find((item) => item.slot === slot) || {
              slot,
              baseTime: "08:00",
              offset: 0,
            };
            return (
              <button
                type="button"
                key={slot}
                aria-label={`Edit ${name} meal time`}
                onClick={() => beginEdit(meal)}
                className="flex min-w-0 flex-col items-center"
                style={{ padding: "10px 4px", borderRadius: 12, textAlign: "center", ...surface }}
              >
                <span className="mb-1.5 flex h-7 w-7 items-center justify-center rounded-full" style={{ background: `${color}1A`, color }}>
                  <Icon size={15} aria-hidden="true" />
                </span>
                <span className="w-full truncate" style={{ fontSize: 11, fontWeight: 700 }}>{name}</span>
                <span className="mt-0.5 whitespace-nowrap text-xs font-semibold tabular-nums">{formatTime(meal.baseTime)}</span>
                <span className="mt-0.5 whitespace-nowrap" style={{ color: colors.muted, fontSize: 10 }}>offset: {meal.offset ?? 0}m</span>
              </button>
            );
          })}
        </div>
        <div className="text-center">
          <button
            type="button"
            aria-label="Edit Meal Routine"
            onClick={openMealEditor}
            className="inline-flex items-center justify-center"
            style={{
              height: 30,
              minHeight: 30,
              padding: "0 12px",
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 500,
              border: `1px solid var(--card-border, ${colors.border})`,
              background: `var(--input-bg, ${colors.card})`,
              color: colors.text,
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Pencil size={13} aria-hidden="true" />
            Edit Meal Routine
          </button>
        </div>
      </section>

      {confirmation && (
        <div role="status" className="mx-[10px] mt-2 rounded-lg text-center" style={{ padding: "7px 10px", background: colors.strip, color: colors.text, fontSize: 12 }}>
          {confirmation}
        </div>
      )}

      {editingSlot && (
        <section
          aria-label="Meal Times editor"
          className="mx-[10px] mt-2 rounded-xl p-3"
          style={surface}
        >
          <div
            className="grid"
            style={{ gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginBottom: 10 }}
          >
            {MEALS.map(({ slot, name }) => {
              const meal = mealRoutines.find((item) => item.slot === slot) || {
                slot,
                baseTime: "08:00",
                offset: 0,
              };
              const active = editingSlot === slot;
              return (
                <button
                  type="button"
                  key={slot}
                  aria-pressed={active}
                  onClick={() => beginEdit(meal)}
                  style={{
                    height: 28,
                    minHeight: 28,
                    padding: "0 4px",
                    fontSize: 11.5,
                    borderRadius: 7,
                    whiteSpace: "nowrap",
                    border: `1px solid ${active ? "#2563EB" : colors.border}`,
                    background: active ? "rgba(37,99,235,0.12)" : colors.card,
                    color: active ? (light ? "#1D4ED8" : "#93C5FD") : colors.muted,
                  }}
                >
                  {name}
                </button>
              );
            })}
          </div>
          <h3 style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 700 }}>
            Edit {MEALS.find((meal) => meal.slot === editingSlot)?.name || editingSlot}
          </h3>
          {error && <p role="alert" style={{ margin: "0 0 8px", color: "#EF4444", fontSize: 12 }}>{error}</p>}
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs" style={{ color: colors.muted }}>
              Meal time
              <input
                type="time"
                aria-label="Meal time"
                value={editTime}
                onChange={(event) => setEditTime(event.target.value)}
                className="mt-1 w-full rounded-lg px-2 text-sm"
                style={{ height: 38, minHeight: 38, border: `1px solid ${colors.border}`, background: colors.card, color: colors.text }}
              />
            </label>
            <label className="text-xs" style={{ color: colors.muted }}>
              Offset (minutes)
              <input
                type="number"
                min="0"
                max="1440"
                aria-label="Meal offset in minutes"
                value={editOffset}
                onChange={(event) => setEditOffset(event.target.value)}
                className="mt-1 w-full rounded-lg px-2 text-sm"
                style={{ height: 38, minHeight: 38, border: `1px solid ${colors.border}`, background: colors.card, color: colors.text }}
              />
            </label>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setEditingSlot(null)} className="rounded-lg text-xs" style={{ height: 34, minHeight: 34, border: `1px solid ${colors.border}`, color: colors.muted }}>
              Cancel
            </button>
            <button type="button" disabled={saving} onClick={handleSaveMeal} className="rounded-lg text-xs font-semibold disabled:opacity-50" style={{ height: 34, minHeight: 34, background: "#2563EB", color: "#FFFFFF" }}>
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </section>
      )}

      <section aria-labelledby="active-meds-heading">
        <header className="flex items-center justify-between" style={{ padding: "14px 12px 8px" }}>
          <h3 id="active-meds-heading" style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Active Medication Schedules</h3>
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="flex shrink-0 items-center gap-1 rounded-[7px] font-semibold"
            style={{ height: 28, minHeight: 28, padding: "0 10px", borderRadius: 7, background: "#2563EB", color: "#FFFFFF", fontSize: 12 }}
          >
            <Plus size={13} aria-hidden="true" />
            Add Med
          </button>
        </header>

        {!medications.length && (
          <p className="mx-[10px] rounded-[14px] p-4 text-sm" style={{ ...surface, color: colors.muted }}>
            No active medication schedules.
          </p>
        )}
        {medications.map((medicine) => {
          const week = adherence.find((item) => item.id === medicine.id);
          const pillsLeft = Number(medicine.pillsLeft) || 0;
          const refillSoon = pillsLeft <= Number(medicine.refillThreshold ?? 5);
          return (
            <article
              key={medicine.id}
              aria-label={`${medicine.name} medication schedule`}
              className="mx-[10px] mb-[10px] rounded-[14px]"
              style={{ ...surface, padding: "12px 14px" }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <Pill size={15} className="shrink-0" aria-hidden="true" style={{ color: "#EF4444" }} />
                  <p className="min-w-0 truncate" style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>
                    {medicine.name} {medicine.dose}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={medicine.taken}
                    onClick={() => onTake(medicine)}
                    className="rounded-md font-semibold disabled:opacity-50"
                    style={{ height: 28, minHeight: 28, padding: "0 8px", background: "#2563EB", color: "#FFFFFF", fontSize: 11 }}
                  >
                    {medicine.taken ? "Taken" : "Take"}
                  </button>
                  <button
                    type="button"
                    disabled={medicine.taken || medicine.skipped}
                    onClick={() => onSkip(medicine)}
                    className="rounded-md disabled:opacity-50"
                    style={{ height: 28, minHeight: 28, padding: "0 7px", border: `1px solid ${colors.border}`, background: colors.card, color: colors.muted, fontSize: 11 }}
                  >
                    {medicine.skipped ? "Skipped" : "Skip"}
                  </button>
                  <button
                    type="button"
                    aria-label={`Edit ${medicine.name}`}
                    onClick={() => onEditMedication(medicine)}
                    className="flex items-center justify-center rounded-md"
                    style={{ width: 28, height: 28, minWidth: 28, minHeight: 28, padding: 0, border: `1px solid ${colors.border}`, color: colors.muted }}
                  >
                    <Pencil size={12} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <p className="mt-1.5" style={{ margin: "6px 0 0", color: colors.muted, fontSize: 12 }}>
                {formatTime(medicine.calculatedTime)} · {mealRelation(medicine)}
              </p>
              <div className="mt-1.5 flex items-center gap-2 text-xs">
                <span>Pills Left: <strong>{pillsLeft}</strong></span>
                {refillSoon ? (
                  <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ background: light ? "#FEF3C7" : "rgba(245,158,11,0.18)", color: light ? "#B45309" : "#FBBF24" }}>
                    Refill Soon
                  </span>
                ) : (
                  <span style={{ color: colors.muted }}>· Stock OK</span>
                )}
              </div>
              <p className="mt-1.5" style={{ margin: "6px 0 0", color: colors.muted, fontSize: 11.5 }}>
                Taken {week?.taken || 0}/7 days this week
              </p>
            </article>
          );
        })}
      </section>

      <section aria-labelledby="recent-adherence-heading">
        <h3 id="recent-adherence-heading" style={{ margin: 0, padding: "10px 12px 6px", fontSize: 15, fontWeight: 700 }}>
          Recent Adherence
        </h3>
        <div className="mx-[10px] rounded-xl" style={{ ...surface, padding: "10px 12px" }}>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span>Today: {progressTaken} of {progressTotal} taken</span>
            <strong>{progressPct}%</strong>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full" style={{ background: light ? "#E2E8F0" : "#273449" }}>
            <div className="h-full rounded-full" style={{ width: `${progressPct}%`, background: "#2563EB" }} />
          </div>
          <p className="mt-2 text-xs" style={{ marginBottom: 0, color: colors.muted }}>
            {progressTotal === 0
              ? "No doses scheduled today"
              : remaining === 0
                ? progressTaken === progressTotal ? "All doses taken today" : "No doses remaining today"
              : `${remaining} dose${remaining === 1 ? "" : "s"} remaining at ${nextDose ? formatTime(nextDose.calculatedTime) : "--:--"}`}
          </p>
        </div>
      </section>
      <MedQuickAddSheet
        open={quickAddOpen}
        theme={theme}
        mealRoutines={mealRoutines}
        onSave={handleSaveQuickMedication}
        onClose={() => setQuickAddOpen(false)}
      />
    </div>
  );
};
