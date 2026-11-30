import { Bar } from "../components/Bar";
import { Card } from "../components/Card";
import { Empty } from "../components/Empty";
import { streakOf } from "../lib/dates";

export const ChartsView = ({ data }) => {
  const {
    C,
    PAL,
    bestStreak,
    budget,
    catBy,
    doneRate,
    expBy,
    goals,
    habits,
    monthKey,
    pie,
    todayNow,
    totExp,
  } = data;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold">Charts & Analytics</h2>
      <div className="grid grid-cols-3 gap-2">
        {[
          ["Tasks done", doneRate + "%"],
          ["Budget used", (budget > 0 ? Math.round((totExp / budget) * 100) : 0) + "%"],
          ["Best streak", bestStreak + "d"],
        ].map(([label, value]) => (
          <Card key={label} className="text-center">
            <p className="text-base font-bold tabular-nums">{value}</p>
            <p className="text-[10px]" style={{ color: C.t2 }}>{label}</p>
          </Card>
        ))}
      </div>
      <p className="text-sm font-semibold">Expenses by item ({monthKey})</p>
      {totExp > 0 ? (
        <div className="flex items-center gap-4">
          <div role="img" aria-label="Expense pie chart" className="w-28 h-28 rounded-full shrink-0" style={{ background: "conic-gradient(" + pie + ")" }} />
          <ul className="flex-1 min-w-0 text-xs space-y-1">
            {expBy.map(([name, value], index) => (
              <li key={name} className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: PAL[index % 7] }} />
                <span className="truncate">{name}</span>
                <span className="ml-auto tabular-nums">{Math.round((value / totExp) * 100)}%</span>
              </li>
            ))}
          </ul>
        </div>
      ) : <Empty>No expenses this month.</Empty>}
      <p className="text-sm font-semibold">Tasks per category</p>
      {catBy.length
        ? catBy.map(([category, count]) => (
          <div key={category}>
            <div className="flex justify-between text-xs mb-1"><span>{category}</span><span>{count}</span></div>
            <Bar pct={Math.round((count / catBy[0][1]) * 100)} color={C.blue} />
          </div>
        ))
        : <Empty>No tasks this month.</Empty>}
      <p className="text-sm font-semibold">Habit streaks</p>
      {habits.map((habit) => (
        <div key={habit.id}>
          <div className="flex justify-between text-xs mb-1"><span>{habit.name}</span><span>{"\ud83d\udd25"} {streakOf(habit.log, todayNow)}d</span></div>
          <Bar pct={Math.min(100, streakOf(habit.log, todayNow) * 10)} color={C.am} />
        </div>
      ))}
      <p className="text-sm font-semibold">Savings goals</p>
      {goals.map((goal) => {
        const pct = Math.min(100, Math.round((goal.saved / goal.target) * 100));
        return (
          <div key={goal.id}>
            <div className="flex justify-between text-xs mb-1"><span>{goal.name}</span><span>{pct}%</span></div>
            <Bar pct={pct} color={pct >= 100 ? C.em : C.blue} />
          </div>
        );
      })}
    </div>
  );
};
