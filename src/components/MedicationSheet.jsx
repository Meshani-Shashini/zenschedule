import { Sheet } from "./Sheet";

export const MedicationSheet = ({ open, editing, form, setForm, meals, days, onSave, onClose }) => open && (
  <Sheet title={editing ? "Edit medication" : "Add medication"} onClose={onClose}>
    <div className="space-y-3">
      <label className="text-xs block" style={{ color: "var(--t2)" }}>Name *<input value={form.name} maxLength={60} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Metformin" aria-label="Medication name" className="w-full h-11 rounded-xl px-3 text-sm mt-1 outline-none" style={{ background: "var(--card)", color: "var(--t1)" }} /></label>
      <label className="text-xs block" style={{ color: "var(--t2)" }}>Dose<input value={form.dose} maxLength={30} onChange={(event) => setForm({ ...form, dose: event.target.value })} placeholder="e.g. 500 mg" aria-label="Medication dose" className="w-full h-11 rounded-xl px-3 text-sm mt-1 outline-none" style={{ background: "var(--card)", color: "var(--t1)" }} /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs block" style={{ color: "var(--t2)" }}>Meal anchor<select value={form.meal} onChange={(event) => setForm({ ...form, meal: event.target.value })} aria-label="Meal anchor" className="w-full h-11 rounded-xl px-3 text-sm mt-1 outline-none" style={{ background: "var(--card)", color: "var(--t1)" }}>{meals.map(([meal]) => <option key={meal}>{meal}</option>)}</select></label>
        <label className="text-xs block" style={{ color: "var(--t2)" }}>Offset (minutes)<input type="number" value={form.off} onChange={(event) => setForm({ ...form, off: event.target.value })} aria-label="Offset in minutes" className="w-full h-11 rounded-xl px-3 text-sm mt-1 outline-none" style={{ background: "var(--card)", color: "var(--t1)" }} /></label>
      </div>
      <div>
        <p className="text-xs mb-2" style={{ color: "var(--t2)" }}>Days of week</p>
        <div className="grid grid-cols-7 gap-1">{days.map((day, index) => <button key={day} onClick={() => setForm((current) => { const selectedDays = [...current.days]; selectedDays[index] = selectedDays[index] ? 0 : 1; return { ...current, days: selectedDays }; })} aria-pressed={!!form.days[index]} aria-label={day} className="h-11 rounded-lg text-[10px] font-semibold" style={{ background: form.days[index] ? "var(--blue)" : "var(--line)", color: form.days[index] ? "#fff" : "var(--t2)" }}>{day}</button>)}</div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs block" style={{ color: "var(--t2)" }}>Supply total (days)<input type="number" min="0" value={form.total} onChange={(event) => setForm({ ...form, total: event.target.value })} aria-label="Supply total" className="w-full h-11 rounded-xl px-3 text-sm mt-1 outline-none" style={{ background: "var(--card)", color: "var(--t1)" }} /></label>
        <label className="text-xs block" style={{ color: "var(--t2)" }}>Current day count<input type="number" min="0" value={form.day} onChange={(event) => setForm({ ...form, day: event.target.value })} aria-label="Current day count" className="w-full h-11 rounded-xl px-3 text-sm mt-1 outline-none" style={{ background: "var(--card)", color: "var(--t1)" }} /></label>
      </div>
      <label className="h-11 flex items-center justify-between gap-3 text-sm"><span>Fasting flag</span><input type="checkbox" checked={form.fasting} onChange={(event) => setForm({ ...form, fasting: event.target.checked })} aria-label="Fasting flag" className="w-5 h-5" /></label>
      <button onClick={onSave} className="w-full h-11 rounded-xl text-sm font-semibold" style={{ background: "var(--blue)", color: "#fff" }}>{editing ? "Save changes" : "Add medication"}</button>
    </div>
  </Sheet>
);
