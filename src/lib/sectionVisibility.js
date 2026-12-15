export const showAllSections = (off, categories) => {
  const next = { ...off };
  categories.forEach((category) => { delete next[category]; });
  return next;
};

export const hideAllSections = (off, categories) => {
  const keepVisible = categories[0];
  if (!keepVisible) return off;
  const next = { ...off };
  categories.forEach((category) => {
    if (category === keepVisible) delete next[category];
    else next[category] = true;
  });
  return next;
};

export const toggleSection = (off, category) => ({
  ...off,
  [category]: !off[category],
});

export const getSectionVisibility = (off, categories) => {
  const visibleCount = categories.filter((category) => !off[category]).length;
  return {
    visibleCount,
    showAllDisabled: visibleCount === categories.length,
    hideAllDisabled: visibleCount <= 1,
  };
};
