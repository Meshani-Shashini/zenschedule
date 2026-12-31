import { useState } from "react";
import { Bar } from "../components/Bar";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Empty } from "../components/Empty";
import { Pill, Plus } from "lucide-react";

const mealNames = {
  BREAKFAST: "Breakfast",
  LUNCH: "Lunch",
  DINNER: "Dinner",
  BEDTIME: "Bedtime",
};

const timeLabel = (time) => {
  const [hour, minute] = time.split(":").map(Number);
  return new Date(2000, 0, 1, hour, minute).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

export const MedsHub = ({ data, actions }) => {
  const { mealRoutines, medications, adherence, dailyProgress } = data;
  const { onSaveMeal, onAddMedication, onEditMedication, onTake, onSkip } = actions;
  const [editing, setEditing] = useState(null);
  const [editTime, setEditTime] = useState("");
  const [editOffset, setEditOffset] = useState("30");
  const [saving, setSaving] = useState(false);

  const beginEdit = (meal) => {
    setEditing(meal.slot);
    setEditTime(meal.baseTime);
    setEditOffset(String(meal.offset));
  };
  const saveMeal = async () => {
    const offset = Number(editOffset);
    if (!editTime || !Number.isInteger(offset) || offset < 0 || offset > 1440) return;
    setSaving(true);
    try {
      const saved = await onSaveMeal(editing, editTime, offset);
      if (saved !== false) setEditing(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 pb-4">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Meds & Meals</h2>
          <p className="text-xs" style={{ color: "var(--t2)" }}>Medication times follow your meal routine.</p>
        </div>
        <Button size="sm" icon={Plus} onClick={onAddMedication}>Add medicine</Button>
      </header>

      <section className="space-y-2" aria-labelledby="meal-times-heading">
        <h3 id="meal-times-heading" className="text-sm font-semibold">Meal Times</h3>
        <div className="grid grid-cols-2 gap-2">
          {mealRoutines.map((meal) => (
            <Card key={meal.slot} className="space-y-2">
              <p className="text-xs font-semibold" style={{ color: "var(--t2)" }}>{mealNames[meal.slot] || meal.slot}</p>
              <p className="text-lg font-bold tabular-nums">{timeLabel(meal.baseTime)}</p>
              <p className="text-xs" style={{ color: "var(--t2)" }}>Default offset: {meal.offset} min</p>
              <Button variant="secondary" size="sm" className="w-full" onClick={() => beginEdit(meal)}>Edit Meal Routine</Button>
            </Card>
          ))}
        </div>
      </section>

      {editing && (
        <Card className="space-y-3">
          <h3 className="text-sm font-semibold">Edit {mealNames[editing]} routine</h3>
          <label className="block space-y-1 text-xs" style={{ color: "var(--t2)" }}>
            Meal time
            <input type="time" value={editTime} onChange={(event) => setEditTime(event.target.value)} className="h-11 w-full rounded-xl border px-3 text-sm" style={{ borderColor: "var(--line)", background: "var(--card)", color: "var(--t1)" }} />
          </label>
          <label className="block space-y-1 text-xs" style={{ color: "var(--t2)" }}>
            Default medication offset (minutes)
            <input type="text" inputMode="numeric" value={editOffset} onChange={(event) => setEditOffset(event.target.value.replace(/\D/g, ""))} className="h-11 w-full rounded-xl border px-3 text-sm" style={{ borderColor: "var(--line)", background: "var(--card)", color: "var(--t1)" }} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button disabled={saving} onClick={saveMeal}>{saving ? "Saving..." : "Save routine"}</Button>
          </div>
        </Card>
      )}

      <section className="space-y-2" aria-labelledby="active-meds-heading">
        <h3 id="active-meds-heading" className="text-sm font-semibold">Active medicines</h3>
        {!medications.length && <Empty>No medicines added yet.</Empty>}
        {medications.map((medicine) => {
          const week = adherence.find((item) => item.id === medicine.id);
          return (
            <Card key={medicine.id} className="space-y-3 border-l-4" style={{ borderLeftColor: "var(--red)" }}>
              <div className="flex items-start gap-2">
                <Pill size={19} aria-hidden="true" style={{ color: "var(--red)" }} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{medicine.name} <span style={{ color: "var(--t2)" }}>{medicine.dose}</span></p>
                  <p className="text-xs" style={{ color: "var(--t2)" }}>{medicine.mealRelation || medicine.meal} · {timeLabel(medicine.calculatedTime)}</p>
                </div>
                {medicine.pillsLeft <= medicine.refillThreshold && <Badge tone="warn">Refill Soon</Badge>}
              </div>
              <div className="flex items-center justify-between text-xs">
                <span>Pills Left</span>
                <strong>{medicine.pillsLeft}</strong>
              </div>
              <p className="text-xs" style={{ color: "var(--t2)" }}>Taken {week?.taken || 0}/7 days this week</p>
              <Bar pct={dailyProgress.total ? (dailyProgress.taken / dailyProgress.total) * 100 : 0} color="var(--em)" height={6} />
              <div className="grid grid-cols-2 gap-2">
                <Button size="sm" disabled={medicine.taken} onClick={() => onTake(medicine)}>{medicine.taken ? "Taken" : "Take"}</Button>
                <Button size="sm" variant="secondary" disabled={medicine.taken || medicine.skipped} onClick={() => onSkip(medicine)}>{medicine.skipped ? "Skipped" : "Skip"}</Button>
              </div>
              <Button variant="ghost" size="sm" className="w-full" onClick={() => onEditMedication(medicine)}>Edit medicine</Button>
            </Card>
          );
        })}
      </section>
    </div>
  );
};
