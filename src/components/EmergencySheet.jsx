import { Sheet } from "./Sheet";

export const EmergencySheet = ({ emergency, onChange, onClose }) => {
  const update = (key, value) => onChange({ ...emergency, [key]: value });
  const field = (key, label, type = "text", placeholder = "") => (
    <label key={key} className="block text-xs" style={{ color: "var(--t2)" }}>
      {label}
      <input
        type={type}
        value={emergency[key] || ""}
        maxLength={80}
        placeholder={placeholder}
        onChange={(event) => update(key, event.target.value)}
        className="mt-1 w-full rounded-2xl border border-white/5 px-3 py-2.5 text-sm outline-none"
        style={{ minHeight: 44, background: "var(--card)", color: "var(--t1)" }}
      />
    </label>
  );

  return (
    <Sheet title="Emergency card" onClose={onClose}>
      <div className="space-y-3">
        {field("name", "Full name")}
        {field("blood", "Blood group")}
        {field("allergies", "Allergies")}
        {field("conditions", "Medical conditions")}
        {field("meds", "Key medications")}
      </div>
      <div className="space-y-3 rounded-2xl border border-white/5 p-3" style={{ background: "var(--card)" }}>
        <p className="text-sm font-semibold" style={{ color: "var(--t1)" }}>Primary emergency contact</p>
        {field("contactName", "Name")}
        {field("contactRelation", "Relation")}
        {field("contactPhone", "Phone", "tel", "+94 77 123 4567")}
      </div>
      <div className="space-y-3 rounded-2xl border border-white/5 p-3" style={{ background: "var(--card)" }}>
        <p className="text-sm font-semibold" style={{ color: "var(--t1)" }}>Second emergency contact</p>
        {field("contact2Name", "Name")}
        {field("contact2Relation", "Relation")}
        {field("contact2Phone", "Phone", "tel", "+94 71 987 6543")}
      </div>
      {[emergency.contactPhone || emergency.phone, emergency.contact2Phone || emergency.phone2]
        .filter((phone) => phone && phone.trim())
        .map((phone, index) => (
          <a
            key={phone}
            href={"tel:" + phone.replace(/[^+\d]/g, "")}
            className="block rounded-2xl py-3 text-center text-sm font-semibold"
            style={{ background: "var(--red)", color: "#fff", minHeight: 44 }}
          >
            {"\ud83d\udcde"} Call contact {index + 1}
          </a>
        ))}
    </Sheet>
  );
};
