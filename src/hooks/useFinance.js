import { useState } from "react";
import { useTombstoned } from "./useTombstoned";

const DEFAULT_HABITS = [
  { id: "h1", name: "Drink water", log: [] },
  { id: "h2", name: "Workout", log: [] },
  { id: "h3", name: "Read", log: [] },
];
const DEFAULT_GOALS = [{ id: "g1", name: "Buy Laptop", target: 150000, saved: 0 }];

export const toggleHabitDate = (habits, id, date) =>
  habits.map((habit) => habit.id === id
    ? { ...habit, log: habit.log.includes(date) ? habit.log.filter((entry) => entry !== date) : [...habit.log, date] }
    : habit);

export const useFinance = (saved) => {
  const [creditPaid, setCreditPaid] = useState(saved.creditPaid || 0);
  const [cpAmt, setCpAmt] = useState("");
  const [initialHabits] = useState(() => saved.habits || DEFAULT_HABITS);
  const habitsCollection = useTombstoned(initialHabits);
  const { items: habits, rawItems: rawHabits, set: setHabits, replace: replaceHabits } = habitsCollection;
  const [initialGoals] = useState(() => (saved.goals || DEFAULT_GOALS).map((goal) => (
    goal.deleted === true ? goal : { ...goal, saved: Math.min(goal.saved, goal.target) }
  )));
  const goalsCollection = useTombstoned(initialGoals);
  const { items: goals, rawItems: rawGoals, set: setGoals, replace: replaceGoals } = goalsCollection;
  const [surplus, setSurplus] = useState(() =>
    (saved.surplus || 0) + (saved.goals || [])
      .filter((goal) => goal.deleted !== true)
      .reduce((total, goal) => total + Math.max(0, goal.saved - goal.target), 0),
  );
  const [hName, setHName] = useState("");
  const [gForm, setGForm] = useState({ name: "", target: "" });
  const [gAdd, setGAdd] = useState({});
  const [initialLedger] = useState(() => saved.ledger || []);
  const ledgerCollection = useTombstoned(initialLedger);
  const { items: ledger, rawItems: rawLedger, set: setLedger, replace: replaceLedger } = ledgerCollection;
  const [budget, setBudget] = useState(saved.budget ?? 0);
  const [creditOpen, setCreditOpen] = useState(saved.creditOpen ?? 0);
  const [budEdit, setBudEdit] = useState(false);
  const [mCredit, setMCredit] = useState(false);
  const [txf, setTxf] = useState({ name: "", amt: "", inc: false, credit: false, shopping: false, qty: "1", unit: "pcs" });

  return {
    budEdit, budget, creditOpen, creditPaid, cpAmt, gAdd, gForm, goals, rawGoals, hName, habits, rawHabits, ledger, rawLedger,
    mCredit, setBudEdit, setBudget, setCreditOpen, setCreditPaid, setCpAmt, setGAdd, setGForm,
    setGoals, replaceGoals, setHName, setHabits, replaceHabits, setLedger, replaceLedger, setMCredit, setSurplus, setTxf, surplus, txf,
  };
};
