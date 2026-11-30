export const taskSeriesTargets = (items, item, scope = "one") => {
  if (!item) return [];
  if (scope === "future" && item.seriesId) {
    const itemDate = item.date || "";
    return items.filter((candidate) =>
      candidate.seriesId === item.seriesId &&
      (!itemDate || (candidate.date || "") >= itemDate)
    );
  }
  return items.filter((candidate) => candidate.id === item.id);
};

export const removeTaskTargets = (items, targets) => {
  const ids = new Set(targets.map((item) => item.id));
  return items.filter((item) => !ids.has(item.id));
};
