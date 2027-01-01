import { createDeviceScopedId } from "./deviceIds";
import { createUuid, deleteRow, insertRow, query, updateRow } from "./db";
import { syncNativeMedicationReminders } from "./nativeReminders";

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
    ...( ["BEFORE_MEAL", "AFTER_MEAL", "WITH_MEAL", "INDEPENDENT"].includes(medicine.relation)
      ? { relation: medicine.relation }
      : {}),
    days,
    total,
    day: Math.min(day, total),
    fasting: !!medicine.fasting,
    refillThreshold: Number.isFinite(+medicine.refillThreshold)
      ? Math.max(0, Math.floor(+medicine.refillThreshold))
      : 5,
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

const clockMinutes = (value) => {
  const match = String(value || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) {
    throw new TypeError("Meal time must be a valid HH:mm value.");
  }
  return Number(match[1]) * 60 + Number(match[2]);
};

const formatClock = (minutes) =>
  `${String(Math.floor(((minutes % 1440) + 1440) % 1440 / 60)).padStart(2, "0")}:${String(((minutes % 1440) + 1440) % 60).padStart(2, "0")}`;

export const calculateMedicationTime = (baseTime, relation, offsetMins) => {
  const base = clockMinutes(baseTime);
  const offset = Number.isFinite(offsetMins) ? offsetMins : 0;
  const direction = relation === "BEFORE_MEAL" ? -1 : relation === "AFTER_MEAL" ? 1 : 0;
  return formatClock(base + direction * offset);
};

export const cascadeMealRoutineUpdate = async (mealSlot, newBaseTime, newOffsetMins) => {
  const base = clockMinutes(newBaseTime);
  if (!Number.isInteger(newOffsetMins) || newOffsetMins < 0 || newOffsetMins > 1440) {
    throw new RangeError("Meal offset must be an integer from 0 to 1440 minutes.");
  }
  const slot = String(mealSlot).toUpperCase();
  const routine = (await query("SELECT meal_slot FROM meal_routines WHERE meal_slot = ?", [slot]))[0];
  if (!routine) throw new Error(`Unknown meal slot: ${slot}`);
  const now = Date.now();
  await updateRow("meal_routines", "meal_slot", slot, {
    base_time: formatClock(base),
    default_offset_mins: newOffsetMins,
    updated_at: now,
  });
  const medications = await query(
    "SELECT * FROM medication_schedules WHERE is_active = 1 AND meal_slot = ?",
    [slot],
  );
  const updated = [];
  for (const medication of medications) {
    const calculatedTime = calculateMedicationTime(newBaseTime, medication.meal_relation, newOffsetMins);
    await updateRow("medication_schedules", "id", medication.id, {
      calculated_time: calculatedTime,
      updated_at: now,
    });
    updated.push({ ...medication, calculated_time: calculatedTime });
  }
  const activeMeds = await query("SELECT * FROM medication_schedules WHERE is_active = 1");
  void syncNativeMedicationReminders(activeMeds).catch((error) => {
    console.error("Could not sync native medication reminders", error);
  });
  return { mealSlot: slot, medications: updated };
};

export const recordMedicationTake = async (medicationId, administeredAt = Date.now()) => {
  const medication = (await query("SELECT * FROM medication_schedules WHERE id = ? AND is_active = 1", [medicationId]))[0];
  if (!medication) throw new Error("Medication schedule was not found.");
  const remaining = Math.max(0, Number(medication.current_stock) - 1);
  await updateRow("medication_schedules", "id", medicationId, {
    current_stock: remaining,
    updated_at: administeredAt,
  });
  const logId = createUuid();
  await insertRow("medication_logs", "id", {
    id: logId,
    medication_id: medicationId,
    medicine_name: medication.medicine_name,
    dose_amount: medication.dose_amount,
    scheduled_epoch: Math.floor(administeredAt / 1000),
    administered_epoch: Math.floor(administeredAt / 1000),
    status: "TAKEN",
    is_archived: 0,
  });
  let refillTaskId = null;
  if (remaining <= Number(medication.refill_threshold)) {
    const existing = (await query(
      "SELECT id FROM dynamic_tasks WHERE is_archived = 0 AND is_completed = 0 AND title LIKE ? LIMIT 1",
      [`Refill ${medication.medicine_name} (%`],
    ))[0];
    if (!existing) {
      refillTaskId = await insertRow("dynamic_tasks", "id", {
        id: createUuid(),
        title: `Refill ${medication.medicine_name} (${remaining} doses remaining)`,
        entry_type: "TASK",
        priority: "HIGH",
        duration_minutes: 15,
        is_fixed_time: 0,
        start_epoch: null,
        end_epoch: null,
        is_completed: 0,
        is_archived: 0,
        created_at: administeredAt,
        completed_at: null,
      });
    }
  }
  return { medicationId, remaining, logId, refillTaskId };
};

export const recordMedicationSkip = async (medicationId, scheduledAt = Date.now()) => {
  const medication = (await query("SELECT * FROM medication_schedules WHERE id = ? AND is_active = 1", [medicationId]))[0];
  if (!medication) throw new Error("Medication schedule was not found.");
  const scheduledEpoch = Math.floor(scheduledAt / 1000);
  const existing = (await query(
    "SELECT id FROM medication_logs WHERE medication_id = ? AND scheduled_epoch = ? AND status = 'SKIPPED' LIMIT 1",
    [medicationId, scheduledEpoch],
  ))[0];
  if (existing) return { medicationId, logId: existing.id, recorded: false };
  const logId = createUuid();
  await insertRow("medication_logs", "id", {
    id: logId,
    medication_id: medicationId,
    medicine_name: medication.medicine_name,
    dose_amount: medication.dose_amount,
    scheduled_epoch: scheduledEpoch,
    administered_epoch: null,
    status: "SKIPPED",
    is_archived: 0,
  });
  return { medicationId, logId, recorded: true };
};

export const completeMedicationSchedule = async (medicationId) => {
  await updateRow("medication_schedules", "id", medicationId, { is_active: 0, updated_at: Date.now() });
};

export const removeMedicationSchedule = (medicationId) =>
  deleteRow("medication_schedules", "id", medicationId);

export const updateMedicationSchedule = (medicationId, changes) =>
  updateRow("medication_schedules", "id", medicationId, changes);

