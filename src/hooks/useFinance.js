import { useState } from "react";

const DEFAULT_HABITS = [
  { id: "h1", name: "Drink water", log: [] },
  { id: "h2", name: "Workout", log: [] },
  { id: "h3", name: "Read", log: [] },
];
const DEFAULT_GOALS = [{ id: "g1", name: "Buy Laptop", target: 150000, saved: 0 }];

export const useFinance = (saved) => {
  const [creditPaid, setCreditPaid] = useState(saved.creditPaid || 0);
  const [cpAmt, setCpAmt] = useState("");
  const [habits, setHabits] = useState(() => saved.habits || DEFAULT_HABITS);
  const [goals, setGoals] = useState(() => (saved.goals || DEFAULT_GOALS).map((goal) => ({
    ...goal,
    saved: Math.min(goal.saved, goal.target),
  })));
  const [surplus, setSurplus] = useState(() =>
    (saved.surplus || 0) + (saved.goals || []).reduce((total, goal) => total + Math.max(0, goal.saved - goal.target), 0),
  );
  const [hName, setHName] = useState("");
  const [gForm, setGForm] = useState({ name: "", target: "" });
  const [gAdd, setGAdd] = useState({});
  const [ledger, setLedger] = useState(() => saved.ledger || []);
  const [budget, setBudget] = useState(saved.budget ?? 0);
  const [creditOpen, setCreditOpen] = useState(saved.creditOpen ?? 0);
  const [budEdit, setBudEdit] = useState(false);
  const [mCredit, setMCredit] = useState(false);
  const [txf, setTxf] = useState({ name: "", amt: "", inc: false, credit: false, shopping: false, qty: "1", unit: "pcs" });

  return {
    budEdit, budget, creditOpen, creditPaid, cpAmt, gAdd, gForm, goals, hName, habits, ledger,
    mCredit, setBudEdit, setBudget, setCreditOpen, setCreditPaid, setCpAmt, setGAdd, setGForm,
    setGoals, setHName, setHabits, setLedger, setMCredit, setSurplus, setTxf, surplus, txf,
  };
};
