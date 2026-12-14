import { createDeviceScopedId } from "./deviceIds";

export const normalizeMedication = (medicine) => {
  if (!medicine || typeof medicine !== "object") return null;
  const name = typeof medicine.name === "string" ? medicine.name.trim() : "";
  if (!name) return null;
  const legacyDays = Array.isArray(medicine.freq) ? medicine.freq : null;
  const days = Array.isArray(medicine.days)
    ? medicine.days.map((value) => value ? 1 : 0).slice(0, 7)
    : legacyDays ? legacyDays.map((value) => value ? 1 : 0).slice(0, 7) : Array(7).fill(1);
  while (days.length < 7) days.push(1);
  const total = Number.isFinite(+medicine.total) ? Math.max(0, Math.floor(+medicine.total)) : 0;
  const day = Number.isFinite(+medicine.day) ? Math.max(0, Math.floor(+medicine.day)) : 0;
  return {
    id: typeof medicine.id === "string" && medicine.id ? medicine.id : createDeviceScopedId("med-"),
    name,
    dose: typeof medicine.dose === "string" ? medicine.dose : "",
    meal: ["Breakfast", "Lunch", "Dinner", "Bedtime"].includes(medicine.meal) ? medicine.meal : "Breakfast",
    off: Number.isFinite(+medicine.off) ? Math.floor(+medicine.off) : 0,
    days,
    total,
    day: Math.min(day, total),
    fasting: !!medicine.fasting,
    ...(Number.isFinite(medicine.updatedAt) && medicine.updatedAt > 0
      ? { updatedAt: medicine.updatedAt }
      : {}),
    ...(typeof medicine.deleted === "boolean" ? { deleted: medicine.deleted } : {}),
  };
};

export const migrateMedications = (medications, fallback = []) => {
  if (!Array.isArray(medications)) medications = fallback;
  const seen = new Set();
  return medications.map(normalizeMedication).filter((medicine) => {
    if (!medicine || seen.has(medicine.id)) return false;
    seen.add(medicine.id);
    return true;
  });
};

export const medicationDaysRemaining = (medicine) => {
  if (!medicine) return 0;
  return Math.max(0, (Number.isFinite(+medicine.total) ? +medicine.total : 0) - (Number.isFinite(+medicine.day) ? +medicine.day : 0));
};

export const medicationRefillNeeded = (medicine) => medicationDaysRemaining(medicine) <= 3;
