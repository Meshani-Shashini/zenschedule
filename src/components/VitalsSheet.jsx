import { Empty } from "./Empty";
import { Sheet } from "./Sheet";

const TYPES = ["Blood pressure", "Blood sugar", "Weight", "Temperature"];

export const VitalsSheet = ({ open, form, setForm, vitals, onAdd, onDelete, onClose }) => open && (
  <Sheet title="Vitals log" onClose={onClose}>
    <div className="flex gap-2">
      <select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })} className="rounded-xl px-2 py-2 text-sm outline-none" style={{ background: "var(--card)", color: "var(--t1)" }}>
        {TYPES.map((type) => <option key={type}>{type}</option>)}
      </select>
      <input value={form.val} maxLength={14} onChange={(event) => setForm({ ...form, val: event.target.value })} placeholder="e.g. 128/82" className="flex-1 min-w-0 rounded-xl px-3 py-2 text-sm outline-none" style={{ background: "var(--card)", color: "var(--t1)" }} />
      <button onClick={onAdd} className="rounded-xl px-3 py-2 text-sm font-semibold shrink-0" style={{ background: "var(--blue)", color: "#fff" }}>Add</button>
    </div>
    {vitals.length === 0 && <Empty>No readings yet.</Empty>}
    {[...vitals].reverse().slice(0, 15).map((vital) => (
      <div key={vital.id} className="flex justify-between items-center text-sm border-t pt-2" style={{ borderColor: "var(--line)" }}>
        <span>{vital.type}</span>
        <span className="flex items-center gap-3">
          <b className="tabular-nums">{vital.val}</b>
          <span className="text-xs" style={{ color: "var(--t2)" }}>{vital.d}</span>
          <button onClick={() => onDelete(vital.id)} aria-label="Remove reading" className="text-xs" style={{ color: "var(--t3)" }}>{"\u2715"}</button>
        </span>
      </div>
    ))}
  </Sheet>
);
