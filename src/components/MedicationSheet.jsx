import { OptionPicker } from "./PickerSheet";
import { Sheet } from "./Sheet";
import { Toggle } from "./Toggle";

export const MedicationSheet = ({ open, editing, form, setForm, meals, days, onSave, onClose }) => open && (
  <Sheet
    title={editing ? "Edit medication" : "Add medication"}
    onClose={onClose}
    footer={
      <button
        type="button"
        onClick={onSave}
        className="w-full rounded-xl text-sm font-semibold"
        style={{ minHeight: "var(--hit)", background: "var(--blue)", color: "var(--on-blue)" }}
      >
        {editing ? "Save changes" : "Add medication"}
      </button>
    }
  >
    <div className="space-y-4">
      <label className="block text-xs" style={{ color: "var(--t2)" }}>
        Name *
        <input
          value={form.name}
          maxLength={60}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
          placeholder="e.g. Metformin"
          aria-label="Medication name"
          className="mt-1 h-11 w-full rounded-xl px-3 text-sm outline-none"
          style={{ background: "var(--card)", color: "var(--t1)" }}
        />
      </label>

      <label className="block text-xs" style={{ color: "var(--t2)" }}>
        Dose
        <input
          value={form.dose}
          maxLength={30}
          onChange={(event) => setForm({ ...form, dose: event.target.value })}
          placeholder="e.g. 500 mg"
          aria-label="Medication dose"
          className="mt-1 h-11 w-full rounded-xl px-3 text-sm outline-none"
          style={{ background: "var(--card)", color: "var(--t1)" }}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0 space-y-1">
          <span className="block text-xs" style={{ color: "var(--t2)" }}>Meal anchor</span>
          <OptionPicker
            label="Meal anchor"
            ariaLabel="Meal anchor"
            value={form.meal}
            onChange={(meal) => setForm({ ...form, meal })}
            className="w-full justify-between"
            options={meals.map(([meal]) => ({ value: meal, label: meal }))}
          />
        </div>
        <label className="block min-w-0 text-xs" style={{ color: "var(--t2)" }}>
          Offset (minutes)
          <input
            type="number"
            value={form.off}
            onChange={(event) => setForm({ ...form, off: event.target.value })}
            aria-label="Offset in minutes"
            className="mt-1 h-11 w-full rounded-xl px-3 text-sm outline-none"
            style={{ background: "var(--card)", color: "var(--t1)" }}
          />
        </label>
      </div>

      <div>
        <p className="mb-2 text-xs font-medium" style={{ color: "var(--t2)" }}>Days of week</p>
        <div className="grid grid-cols-4 justify-items-center gap-2">
          {days.map((day, index) => {
            const selected = !!form.days[index];
            return (
              <button
                type="button"
                key={day}
                onClick={() => setForm((current) => {
                  const selectedDays = [...current.days];
                  selectedDays[index] = selectedDays[index] ? 0 : 1;
                  return { ...current, days: selectedDays };
                })}
                aria-pressed={selected}
                aria-label={day}
                className="rounded-full text-xs font-semibold transition-colors"
                style={{
                  width: "var(--hit)",
                  minWidth: "var(--hit)",
                  height: "var(--hit)",
                  minHeight: "var(--hit)",
                  border: `1px solid ${selected ? "var(--blue)" : "var(--line)"}`,
                  background: selected ? "var(--blue)" : "var(--card)",
                  color: selected ? "var(--on-blue)" : "var(--t2)",
                }}
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="block min-w-0 text-xs" style={{ color: "var(--t2)" }}>
          Supply total (days)
          <input
            type="number"
            min="0"
            value={form.total}
            onChange={(event) => setForm({ ...form, total: event.target.value })}
            aria-label="Supply total"
            className="mt-1 h-11 w-full rounded-xl px-3 text-sm outline-none"
            style={{ background: "var(--card)", color: "var(--t1)" }}
          />
        </label>
        <label className="block min-w-0 text-xs" style={{ color: "var(--t2)" }}>
          Current day count
          <input
            type="number"
            min="0"
            value={form.day}
            onChange={(event) => setForm({ ...form, day: event.target.value })}
            aria-label="Current day count"
            className="mt-1 h-11 w-full rounded-xl px-3 text-sm outline-none"
            style={{ background: "var(--card)", color: "var(--t1)" }}
          />
        </label>
      </div>

      <div
        className="border p-3"
        style={{ background: "var(--card)", borderColor: "var(--line)", borderRadius: "var(--radius-lg)" }}
      >
        <Toggle
          checked={!!form.fasting}
          onChange={(fasting) => setForm({ ...form, fasting })}
          label="Fasting lab test required"
          description="Note this requirement for the medication."
        />
      </div>
    </div>
  </Sheet>
);
