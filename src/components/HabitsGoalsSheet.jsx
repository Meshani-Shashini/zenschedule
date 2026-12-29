import { useState } from "react";
import { streakOf } from "../lib/dates";
import { Accordion } from "./Accordion";
import { Badge } from "./Badge";
import { Bar } from "./Bar";
import { Button } from "./Button";
import { Card } from "./Card";
import { IconButton } from "./IconButton";
import { ListRow } from "./ListRow";
import { SegmentedControl } from "./SegmentedControl";
import { Sheet } from "./Sheet";
import { Check, Flame, Info, Plus, Trash2 } from "./icons";

export const HabitsGoalsSheet = ({ data, actions }) => {
  const { baseCur, gAdd, gForm, habits, hName, goals, today, formatAmount, surplus } = data;
  const {
    addGoal, addHabit, allocateGoal, close, removeGoal, setGAdd, setGForm,
    setGoals, setHabits, setHName, setSurplus, startSnack, toggleHabit,
  } = actions;
  const [section, setSection] = useState("habits");
  const [showHint, setShowHint] = useState(false);

  const habitGroups = habits.reduce((groups, habit) => {
    const key = JSON.stringify([habit.name, [...habit.log].sort()]);
    const group = groups.find((item) => item.key === key);
    if (group) group.items.push(habit);
    else groups.push({ key, items: [habit] });
    return groups;
  }, []);
  const goalGroups = goals.reduce((groups, goal) => {
    const key = JSON.stringify([goal.name, goal.target, goal.saved]);
    const group = groups.find((item) => item.key === key);
    if (group) group.items.push(goal);
    else groups.push({ key, items: [goal] });
    return groups;
  }, []);

  return (
    <Sheet title="Habits & Savings Goals" onClose={close}>
      <SegmentedControl
        options={[
          { value: "habits", label: "Habits" },
          { value: "goals", label: "Goals" },
        ]}
        value={section}
        onChange={setSection}
      />

      {section === "habits" && (
        <div className="space-y-2">
          {habitGroups.map(({ items }) => {
            const habit = items[0];
            const done = habit.log.includes(today);
            return (
              <ListRow
                key={habit.id}
                leading={
                  <IconButton
                    icon={Check}
                    label="Mark done"
                    size={40}
                    className="zs-habit-check"
                    aria-pressed={done}
                    onClick={() => items.forEach((item) => toggleHabit(item.id))}
                  />
                }
                title={
                  <span className="font-semibold">
                    {habit.name} {items.length > 1 && <Badge>×{items.length}</Badge>}
                  </span>
                }
                subtitle={
                  <span className="inline-flex items-center gap-1" style={{ fontSize: "var(--fs-xs)" }}>
                    <Flame aria-hidden="true" size={14} strokeWidth={1.75} style={{ color: "var(--am)" }} />
                    {streakOf(habit.log, today)} day streak
                  </span>
                }
                right={
                  <IconButton
                    icon={Trash2}
                    label={`Delete ${habit.name}`}
                    size={44}
                    style={{ color: "var(--red)" }}
                    onClick={() => {
                      setHabits((current) => current.filter(
                        (item) => !items.some((grouped) => grouped.id === item.id)
                      ));
                      startSnack(`Deleted ${habit.name}`, () => {
                        setHabits((current) => [...current, ...items]);
                      });
                    }}
                  />
                }
              />
            );
          })}
          {habitGroups.length === 0 && (
            <p className="px-3 py-2" style={{ color: "var(--t2)", fontSize: "var(--fs-sm)" }}>No habits yet.</p>
          )}
          <div className="relative">
            <input
              value={hName}
              maxLength={30}
              onChange={(event) => setHName(event.target.value)}
              placeholder="New habit (e.g. Read 20 min)"
              className="w-full min-w-0 rounded-xl px-3 pr-12 outline-none"
              style={{ height: 44, background: "var(--card)", border: "1px solid var(--line)", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
            />
            <IconButton
              icon={Plus}
              label="Add habit"
              className="absolute right-0 top-0"
              onClick={addHabit}
            />
          </div>
        </div>
      )}

      {section === "goals" && (
        <div className="space-y-3">
          {goalGroups.length > 0 ? (
            <div className="space-y-2">
              {goalGroups.map(({ items }) => {
                const goal = items[0];
                const saved = goal.saved * items.length;
                const target = goal.target * items.length;
                const percent = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
                return (
                  <Card key={goal.id} className="space-y-2" style={{ padding: 12, borderRadius: 16 }}>
                    <div className="flex min-w-0 items-center gap-1">
                      <p className="min-w-0 flex-1 truncate font-semibold" style={{ fontSize: "var(--fs-md)" }}>
                        {goal.name} {items.length > 1 && <Badge>×{items.length}</Badge>}
                      </p>
                      <span className="shrink-0 tabular-nums" style={{ fontSize: "var(--fs-sm)" }}>
                        {formatAmount(saved)} / {formatAmount(target)}
                      </span>
                      <IconButton
                        icon={Trash2}
                        label={`Delete ${goal.name}`}
                        size={44}
                        style={{ color: "var(--red)" }}
                        onClick={() => {
                          const savedAmount = items.reduce((total, item) => total + item.saved, 0);
                          items.forEach(removeGoal);
                          startSnack(`Deleted ${goal.name}`, () => {
                            setGoals((current) => [...current, ...items]);
                            setSurplus((current) => current - savedAmount);
                          });
                        }}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <Bar pct={percent} color={percent >= 100 ? "var(--em)" : "var(--blue)"} height={6} />
                      </div>
                      <span className="shrink-0 tabular-nums" style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>{percent}%</span>
                    </div>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        inputMode="decimal"
                        value={gAdd[goal.id] || ""}
                        onChange={(event) => setGAdd({ ...gAdd, [goal.id]: event.target.value })}
                        placeholder="Add savings"
                        className="w-full min-w-0 rounded-xl px-3 pr-12 outline-none"
                        style={{ height: 44, background: "var(--card)", border: "1px solid var(--line)", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
                      />
                      <IconButton
                        icon={Plus}
                        label="Add savings"
                        className="absolute right-0 top-0"
                        onClick={() => allocateGoal(goal.id)}
                      />
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <p style={{ color: "var(--t2)", fontSize: "var(--fs-sm)" }}>No savings goals yet.</p>
          )}

          <div className="flex items-center justify-between gap-2">
            <Badge tone={surplus > 0 ? "success" : "neutral"}>
              Unallocated Surplus: {baseCur} {formatAmount(surplus)}
            </Badge>
            <IconButton
              icon={Info}
              label={showHint ? "Hide goal explanation" : "Show goal explanation"}
              aria-expanded={showHint}
              onClick={() => setShowHint((visible) => !visible)}
            />
          </div>
          {showHint && (
            <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>
              Savings above a goal&apos;s target move to your next active goal. Anything left over becomes Unallocated Surplus and fills new goals automatically.
            </p>
          )}

          <Accordion title="New goal">
            <div className="space-y-2 py-2">
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={gForm.name}
                  maxLength={30}
                  onChange={(event) => setGForm({ ...gForm, name: event.target.value })}
                  placeholder="Name"
                  className="w-full min-w-0 rounded-xl px-3 outline-none"
                  style={{ height: 44, background: "var(--card)", border: "1px solid var(--line)", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
                />
                <input
                  type="number"
                  min="0"
                  inputMode="decimal"
                  value={gForm.target}
                  onChange={(event) => setGForm({ ...gForm, target: event.target.value })}
                  placeholder="Target"
                  className="w-full min-w-0 rounded-xl px-3 outline-none"
                  style={{ height: 44, background: "var(--card)", border: "1px solid var(--line)", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
                />
              </div>
              <Button variant="primary" onClick={addGoal}>Add goal</Button>
            </div>
          </Accordion>
        </div>
      )}
    </Sheet>
  );
};
