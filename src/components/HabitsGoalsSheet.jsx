import { streakOf } from "../lib/dates";
import { Bar } from "./Bar";
import { Sheet } from "./Sheet";

export const HabitsGoalsSheet = ({ data, actions }) => {
  const { baseCur, gAdd, gForm, habits, hName, goals, today, formatAmount, surplus } = data;
  const { addGoal, addHabit, allocateGoal, close, removeGoal, setGAdd, setGForm, setHabits, setHName, setSurplus, toggleHabit } = actions;

  return (
    <Sheet title="Habits & Savings Goals" onClose={close}>
      <p className="text-sm font-semibold">Habit streaks</p>
      {habits.map((habit) => {
        const done = habit.log.includes(today);
        return <div key={habit.id} className="flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-sm truncate">{habit.name}</p>
            <p className="text-xs" style={{ color: "var(--am)" }}>{"\ud83d\udd25"} {streakOf(habit.log, today)} day streak</p>
          </div>
          <button onClick={() => toggleHabit(habit.id)} aria-pressed={done} className="rounded-xl px-3 py-2 text-sm font-semibold shrink-0" style={{ background: done ? "var(--em)" : "var(--card)", color: done ? "#fff" : "var(--t1)" }}>{done ? "Done \u2713" : "Mark done"}</button>
          <button onClick={() => setHabits((items) => items.filter((item) => item.id !== habit.id))} aria-label={"Remove " + habit.name} className="text-xs px-1" style={{ color: "var(--t3)" }}>{"\u2715"}</button>
        </div>;
      })}
      <div className="flex gap-2">
        <input value={hName} maxLength={30} onChange={(event) => setHName(event.target.value)} placeholder="New habit (e.g. Read 20 min)" className="flex-1 min-w-0 rounded-xl px-3 py-2 text-sm outline-none" style={{ background: "var(--card)", color: "var(--t1)" }} />
        <button onClick={addHabit} className="rounded-xl px-3 py-2 text-sm font-semibold shrink-0" style={{ background: "var(--blue)", color: "#fff" }}>Add</button>
      </div>
      <p className="text-sm font-semibold pt-2">Savings goals ({baseCur})</p>
      <p className="text-xs" style={{ color: "var(--t2)" }}>Savings above a goal's target move to your next active goal. Anything left over becomes Unallocated Surplus and fills new goals automatically.</p>
      {goals.map((goal) => {
        const percent = Math.min(100, Math.round((goal.saved / goal.target) * 100));
        return <div key={goal.id} className="space-y-1.5">
          <div className="flex justify-between text-sm gap-2"><span className="truncate">{goal.name}</span><span className="tabular-nums text-xs shrink-0">{formatAmount(goal.saved)} / {formatAmount(goal.target)} {"\u00b7"} {percent}%</span></div>
          <Bar pct={percent} color={percent >= 100 ? "var(--em)" : "var(--blue)"} />
          <div className="flex gap-2">
            <input type="number" min="0" inputMode="decimal" value={gAdd[goal.id] || ""} onChange={(event) => setGAdd({ ...gAdd, [goal.id]: event.target.value })} placeholder="Add savings" className="flex-1 min-w-0 rounded-xl px-3 py-2 text-sm outline-none" style={{ background: "var(--card)", color: "var(--t1)" }} />
            <button onClick={() => allocateGoal(goal.id)} className="rounded-xl px-3 py-2 text-sm font-semibold shrink-0" style={{ background: "var(--blue)", color: "#fff" }}>+ Add</button>
            <button onClick={() => removeGoal(goal)} aria-label={"Remove " + goal.name} className="text-xs px-1" style={{ color: "var(--t3)" }}>{"\u2715"}</button>
          </div>
        </div>;
      })}
      <p className="text-sm font-semibold tabular-nums" style={{ color: surplus > 0 ? "var(--em)" : "var(--t2)" }}>Unallocated Surplus: {baseCur} {formatAmount(surplus)}</p>
      <div className="flex gap-2">
        <input value={gForm.name} maxLength={30} onChange={(event) => setGForm({ ...gForm, name: event.target.value })} placeholder="Goal (e.g. Buy Laptop)" className="flex-1 min-w-0 rounded-xl px-3 py-2 text-sm outline-none" style={{ background: "var(--card)", color: "var(--t1)" }} />
        <input type="number" min="0" inputMode="decimal" value={gForm.target} onChange={(event) => setGForm({ ...gForm, target: event.target.value })} placeholder="Target" className="w-24 rounded-xl px-3 py-2 text-sm outline-none" style={{ background: "var(--card)", color: "var(--t1)" }} />
        <button onClick={addGoal} className="rounded-xl px-3 py-2 text-sm font-semibold shrink-0" style={{ background: "var(--blue)", color: "#fff" }}>Add</button>
      </div>
    </Sheet>
  );
};
