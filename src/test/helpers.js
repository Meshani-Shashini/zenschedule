export const makeTask = (overrides = {}) => ({
  id: "PT001",
  title: "Test",
  date: "2026-12-04",
  t: 12 * 60,
  pri: "Medium",
  ...overrides,
});

export const at = (isoDateTime) => new Date(isoDateTime).getTime();
