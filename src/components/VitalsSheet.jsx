import { Badge } from "./Badge";
import { Chip } from "./Chip";
import { IconButton } from "./IconButton";
import { ListRow } from "./ListRow";
import { Sheet } from "./Sheet";
import { Activity, Droplet, HeartPulse, Plus, Scale, Thermometer, Trash2 } from "./icons";

const TYPES = [
  { value: "Blood pressure", label: "Blood pressure", icon: HeartPulse, placeholder: "e.g. 128/82 mmHg" },
  { value: "Blood sugar", label: "Sugar", icon: Droplet, placeholder: "e.g. 5.4 mmol/L" },
  { value: "Weight", label: "Weight", icon: Scale, placeholder: "e.g. 68 kg" },
  { value: "Temperature", label: "Temperature", icon: Thermometer, placeholder: "e.g. 36.8 °C" },
];

export const VitalsSheet = ({ open, form, setForm, vitals, onAdd, onDelete, onClose }) => {
  if (!open) return null;

  const selectedType = TYPES.find((type) => type.value === form.type) || TYPES[0];
  const recent = [...vitals].reverse().slice(0, 15);
  const groups = recent.reduce((all, vital) => {
    const key = JSON.stringify([vital.type, vital.val, vital.d]);
    const group = all.find((entry) => entry.key === key);
    if (group) group.items.push(vital);
    else all.push({ key, items: [vital] });
    return all;
  }, []);

  return (
    <Sheet title="Vitals log" onClose={onClose}>
      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Reading type">
        {TYPES.map((type) => {
          const Icon = type.icon;
          return (
            <Chip
              key={type.value}
              size="sm"
              on={form.type === type.value}
              onClick={() => setForm({ ...form, type: type.value })}
              aria-pressed={form.type === type.value}
              className="shrink-0"
            >
              <span className="inline-flex items-center gap-1">
                <Icon aria-hidden="true" size={16} strokeWidth={1.75} />
                {type.label}
              </span>
            </Chip>
          );
        })}
      </div>
      <div className="relative">
        <input
          value={form.val}
          maxLength={14}
          onChange={(event) => setForm({ ...form, val: event.target.value })}
          placeholder={selectedType.placeholder}
          className="w-full min-w-0 rounded-xl px-3 pr-12 outline-none"
          style={{ height: 44, background: "var(--card)", border: "1px solid var(--line)", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
        />
        <IconButton
          icon={Plus}
          label="Add reading"
          className="absolute right-0 top-0"
          onClick={onAdd}
        />
      </div>

      {vitals.length === 0 ? (
        <div className="flex flex-col items-center gap-1 py-6 text-center">
          <Activity aria-hidden="true" size={32} strokeWidth={1.75} style={{ color: "var(--t3)" }} />
          <p style={{ color: "var(--t1)", fontSize: "var(--fs-md)", fontWeight: 600 }}>No readings yet</p>
          <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>Add your first reading above</p>
        </div>
      ) : (
        groups.map(({ items }) => {
          const vital = items[0];
          const type = TYPES.find((entry) => entry.value === vital.type);
          const Icon = type ? type.icon : Activity;
          return (
            <ListRow
              key={vital.id}
              icon={Icon}
              title={
                <span className="inline-flex items-center gap-2" style={{ fontSize: "var(--fs-md)", fontWeight: 600 }}>
                  {vital.val}
                  {items.length > 1 && <Badge>x{items.length}</Badge>}
                </span>
              }
              subtitle={<span style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>{vital.d}</span>}
              right={
                <IconButton
                  icon={Trash2}
                  label="Delete reading"
                  size={20}
                  iconSize={20}
                  style={{ color: "var(--red)" }}
                  onClick={() => items.forEach((item) => onDelete(item.id))}
                />
              }
            />
          );
        })
      )}
    </Sheet>
  );
};
