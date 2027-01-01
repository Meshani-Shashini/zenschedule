const PRIORITY_WEIGHT = { Critical: 4, High: 3, Medium: 2, Low: 1 };

export const byPriority = (a, b) =>
  (PRIORITY_WEIGHT[b.pri || "Medium"] - PRIORITY_WEIGHT[a.pri || "Medium"]) || (a.t - b.t);
