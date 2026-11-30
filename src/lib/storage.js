export const STORAGE_SCHEMA_VERSION = 4;
export const LS_KEY = "zs_data_v1";

export const lsGet = (key, fallback) => {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
};

export const readJson = (key, fallback = {}) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
};

export const migrate = (saved, defaults = {}) => {
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
  const migrated = { ...saved, ...defaults };
  for (const [key, fallback] of Object.entries(defaults)) {
    const value = saved[key];
    if (Array.isArray(fallback)) migrated[key] = Array.isArray(value) ? value : fallback;
    else if (typeof fallback === "boolean") migrated[key] = typeof value === "boolean" ? value : fallback;
    else if (typeof fallback === "number") migrated[key] = typeof value === "number" && Number.isFinite(value) ? value : fallback;
    else if (typeof fallback === "string") migrated[key] = typeof value === "string" ? value : fallback;
    else if (fallback && typeof fallback === "object") {
      migrated[key] = value && typeof value === "object" && !Array.isArray(value) ? value : fallback;
    }
  }
  migrated.version = STORAGE_SCHEMA_VERSION;
  delete migrated.autoIds;
  delete migrated.autoComplete;
  if (saved.skipped && typeof saved.skipped === "object" && !Array.isArray(saved.skipped)) migrated.skipped = saved.skipped;
  else migrated.skipped = {};
  return migrated;
};
