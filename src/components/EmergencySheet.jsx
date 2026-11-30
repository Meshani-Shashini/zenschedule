import { Sheet } from "./Sheet";

export const EmergencySheet = ({ emergency, onChange, onClose }) => (
  <Sheet title="Emergency card" onClose={onClose}>
    {[["name", "Full name"], ["blood", "Blood group"], ["allergies", "Allergies"], ["meds", "Key medications"]].map(([key, label]) => (
      <label key={key} className="text-xs block" style={{ color: "var(--t2)" }}>
        {label}
        <input value={emergency[key] || ""} maxLength={80} onChange={(event) => onChange({ ...emergency, [key]: event.target.value })} className="w-full rounded-xl px-3 py-2.5 text-sm mt-1 outline-none" style={{ background: "var(--card)", color: "var(--t1)" }} />
      </label>
    ))}
    <label className="text-xs block" style={{ color: "var(--t2)" }}>
      Emergency contact phone
      <input type="tel" inputMode="tel" maxLength={20} value={emergency.phone || ""} onChange={(event) => onChange({ ...emergency, phone: event.target.value })} placeholder="e.g. +94 77 123 4567" className="w-full rounded-xl px-3 py-2.5 text-sm mt-1 outline-none" style={{ background: "var(--card)", color: "var(--t1)" }} />
    </label>
    {emergency.phone2 !== undefined
      ? <label className="text-xs block" style={{ color: "var(--t2)" }}>
        Second emergency contact phone
        <div className="flex gap-2 mt-1">
          <input type="tel" inputMode="tel" maxLength={20} value={emergency.phone2} onChange={(event) => onChange({ ...emergency, phone2: event.target.value })} placeholder="e.g. +94 71 987 6543" aria-label="Second emergency contact phone" className="flex-1 min-w-0 rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: "var(--card)", color: "var(--t1)" }} />
          <button onClick={() => { const next = { ...emergency }; delete next.phone2; onChange(next); }} aria-label="Remove second number" className="px-3 rounded-xl" style={{ background: "var(--card)", color: "var(--red)" }}>{"\u2715"}</button>
        </div>
      </label>
      : <button onClick={() => onChange({ ...emergency, phone2: "" })} className="w-full rounded-xl py-2.5 text-sm font-semibold" style={{ background: "var(--card)", color: "var(--blue)" }}>+ Add another number</button>}
    {[emergency.phone, emergency.phone2].filter((phone) => phone && phone.trim()).map((phone, index) => (
      <a key={index} href={"tel:" + phone.replace(/[^+\d]/g, "")} className="block rounded-xl py-3 text-sm font-semibold text-center" style={{ background: "var(--red)", color: "#fff" }}>{"\ud83d\udcde"} Call {phone}</a>
    ))}
  </Sheet>
);
