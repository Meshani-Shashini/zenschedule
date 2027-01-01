import { useMemo, useState } from "react";
import { addDays } from "../lib/dates";
import { medicationRefillNeeded, migrateMedications, recordMedicationSkip, recordMedicationTake } from "../lib/medications";
import { createUuid, insertRow, updateRow } from "../lib/db";
import { useTombstoned } from "./useTombstoned";

export const stampMedicationUpdatedAt = (medications, id, updatedAt) =>
  medications.map((medication) => medication.id === id ? { ...medication, updatedAt } : medication);

export const prepareMedicationScheduleUpdate = (medications, freq, id, update, updatedAt) => {
  const medication = medications.find((item) => item.id === id);
  if (!medication) return null;
  const current = freq[id] || medication.days;
  const next = typeof update === "function" ? update([...current]) : update;
  if (!Array.isArray(next) || (current.length === next.length && current.every((value, index) => value === next[index]))) {
    return null;
  }
  return {
    frequency: next,
    medications: stampMedicationUpdatedAt(medications, id, updatedAt),
  };
};

export const useHealth = ({ saved, selectedDate, today, meals, days, flash, startSnack }) => {
  const [shift, setShift] = useState(saved.shift || 0);
  const [initialMedications] = useState(() => migrateMedications(saved.medications, []));
  const medicationCollection = useTombstoned(initialMedications);
  const {
    items: medications,
    rawItems: rawMedications,
    set: setMedications,
    replace: replaceMedications,
  } = medicationCollection;
  const [freq, setFreq] = useState(() => saved.freq || {});
  const [consult, setConsult] = useState(null);
  const [consultState, setConsultState] = useState(saved.consultState || {});
  const [cForm, setCForm] = useState({ follow: null, note: "" });
  const [emg, setEmg] = useState(saved.emg || {});
  const [initialVitals] = useState(() => saved.vitals || []);
  const vitalsCollection = useTombstoned(initialVitals);
  const { items: vitals, rawItems: rawVitals, set: setVitals, replace: replaceVitals } = vitalsCollection;
  const [vf, setVf] = useState({ type: "Blood pressure", val: "" });
  const [emgO, setEmgO] = useState(false);
  const [vitO, setVitO] = useState(false);
  const [taken, setTaken] = useState(saved.taken || {});
  const [skippedDoses, setSkippedDoses] = useState(saved.skippedDoses || {});
  const [medSheet, setMedSheet] = useState(false);
  const [medEdit, setMedEdit] = useState(null);
  const [medForm, setMedForm] = useState({ name: "", dose: "", meal: "Breakfast", off: "0", days, total: "30", day: "0", fasting: false });

  const anchors = useMemo(() => Object.fromEntries(meals.map(([name, offset]) => [name, 480 + shift + offset])), [meals, shift]);
  const doses = useMemo(() => medications.map((medication) => ({ ...medication, at: anchors[medication.meal] + medication.off })), [medications, anchors]);
  const todayDoses = useMemo(
    () => doses.filter((medication) => (freq[medication.id] || medication.days)[(new Date(selectedDate + "T00:00:00").getDay() + 6) % 7]),
    [doses, freq, selectedDate],
  );
  const mealCards = useMemo(
    () => meals.map(([name]) => ({ n: name, items: todayDoses.filter((dose) => dose.meal === name) })).filter((meal) => meal.items.length),
    [meals, todayDoses],
  );
  const adherence = doses.map((medication) => {
    let expected = 0, takenCount = 0;
    const schedule = freq[medication.id] || medication.days;
    for (let offset = 0; offset < 7; offset++) {
      const date = addDays(today, -offset);
      const weekday = (new Date(date + "T00:00:00").getDay() + 6) % 7;
      if (schedule[weekday]) {
        expected++;
        if (taken[medication.id + "|" + date]) takenCount++;
      }
    }
    return {
      id: medication.id,
      name: medication.name,
      exp: expected,
      taken: takenCount,
      pct: expected ? Math.round((takenCount / expected) * 100) : 0,
      refill: medicationRefillNeeded(medication),
    };
  });

  const touchMedication = (id, updatedAt = Date.now()) => {
    setMedications((items) => stampMedicationUpdatedAt(items, id, updatedAt));
  };
  const setMedicationFrequency = (id, update) => {
    const updatedAt = Date.now();
    const change = prepareMedicationScheduleUpdate(medications, freq, id, update, updatedAt);
    if (!change) return;
    setFreq((schedule) => ({ ...schedule, [id]: change.frequency }));
    setMedications(change.medications);
  };
  const takeMedicationDose = async (medication, date = today) => {
    const result = await recordMedicationTake(medication.id);
    setTaken((current) => ({ ...current, [`${medication.id}|${date}`]: 1 }));
    setMedications((items) => items.map((item) => item.id === medication.id
      ? { ...item, day: Math.min(item.total, item.day + 1), updatedAt: Date.now() }
      : item));
    return result;
  };
  const skipMedicationDose = async (medication, date = today) => {
    const at = new Date(`${date}T00:00:00`);
    const minutes = (anchors[medication.meal] || 480) + medication.off;
    at.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
    const result = await recordMedicationSkip(medication.id, at.getTime());
    setSkippedDoses((current) => ({ ...current, [`${medication.id}|${date}`]: 1 }));
    return result;
  };
  const saveConsultation = (id, value) => {
    const medication = medications.find((item) => item.id === id);
    if (!medication) return;
    setConsultState((state) => ({ ...state, [id]: value }));
    touchMedication(id);
  };

  const emptyMedForm = () => ({ name: "", dose: "", meal: "Breakfast", off: "0", days: [...days], total: "30", day: "0", fasting: false });
  const openMedForm = (medicine = null) => {
    setMedEdit(medicine ? medicine.id : null);
    setMedForm(medicine ? {
      name: medicine.name,
      dose: medicine.dose,
      meal: medicine.meal,
      off: String(medicine.off),
      days: [...(freq[medicine.id] || medicine.days)],
      total: String(medicine.total),
      day: String(medicine.day),
      fasting: !!medicine.fasting,
    } : emptyMedForm());
    setMedSheet(true);
  };
  const saveMedication = async () => {
    if (!medForm.name.trim()) { flash("Medication name is required"); return; }
    const total = Math.max(0, Math.floor(+medForm.total || 0));
    const day = Math.min(total, Math.max(0, Math.floor(+medForm.day || 0)));
    const medicine = {
      id: medEdit || createUuid(),
      name: medForm.name.trim().slice(0, 60),
      dose: medForm.dose.trim().slice(0, 30),
      meal: medForm.meal,
      off: Number.isFinite(+medForm.off) ? Math.floor(+medForm.off) : 0,
      days: medForm.days.map((value) => value ? 1 : 0),
      total,
      day,
      fasting: !!medForm.fasting,
    };
    const mealSlot = medicine.meal.toUpperCase();
    const calculatedTime = (() => {
      const minutes = (anchors[medicine.meal] || 480) + medicine.off;
      return `${String(Math.floor(((minutes % 1440) + 1440) % 1440 / 60)).padStart(2, "0")}:${String(((minutes % 1440) + 1440) % 60).padStart(2, "0")}`;
    })();
    const row = {
      medicine_name: medicine.name,
      form_type: "TABLET",
      dose_amount: medicine.dose,
      meal_slot: mealSlot,
      meal_relation: medicine.off < 0 ? "BEFORE_MEAL" : medicine.off > 0 ? "AFTER_MEAL" : medicine.fasting ? "BEFORE_MEAL" : "WITH_MEAL",
      calculated_time: calculatedTime,
      current_stock: Math.max(0, medicine.total - medicine.day),
      refill_threshold: 5,
      is_active: 1,
      updated_at: Date.now(),
    };
    try {
      if (medEdit) await updateRow("medication_schedules", "id", medicine.id, row);
      else await insertRow("medication_schedules", "id", {
        ...row,
        id: medicine.id,
        created_at: Date.now(),
      });
    } catch (error) {
      flash("Medication could not be saved: " + error.message);
      return;
    }
    if (medEdit) setMedications((items) => items.map((item) => item.id === medEdit ? medicine : item));
    else setMedications((items) => [...items, medicine]);
    setFreq((schedule) => ({ ...schedule, [medicine.id]: medicine.days }));
    setMedSheet(false);
    setMedEdit(null);
    setMedForm(emptyMedForm());
    flash(medEdit ? "Medication updated" : "Medication added");
  };
  const addQuickMedication = ({
    name,
    dose,
    meal,
    off,
    relation,
    currentStock,
    refillThreshold,
    calculatedTime,
    frequency,
  }) => {
    const medicineName = String(name || "").trim().slice(0, 60);
    if (!medicineName) throw new TypeError("Medication name is required.");
    if (!["BEFORE_MEAL", "AFTER_MEAL", "WITH_MEAL", "INDEPENDENT"].includes(relation)) {
      throw new TypeError("Select a valid medication timing.");
    }
    const stock = Number.isSafeInteger(currentStock) && currentStock >= 0 ? currentStock : 30;
    const threshold = Number.isSafeInteger(refillThreshold) && refillThreshold >= 0 ? refillThreshold : 5;
    const medicine = {
      id: createUuid(),
      name: medicineName,
      dose: String(dose || "").trim().slice(0, 30),
      meal,
      relation,
      off: relation === "BEFORE_MEAL" ? -Math.abs(off) : relation === "AFTER_MEAL" ? Math.abs(off) : 0,
      days: frequency === "Weekly"
        ? [1, 0, 0, 0, 0, 0, 0]
        : frequency === "Weekdays"
          ? [1, 1, 1, 1, 1, 0, 0]
          : Array(7).fill(1),
      total: stock,
      day: 0,
      fasting: relation === "BEFORE_MEAL",
      refillThreshold: threshold,
    };
    const now = Date.now();
    const row = {
      id: medicine.id,
      medicine_name: medicine.name,
      form_type: /ml\b/i.test(medicine.dose) ? "SYRUP" : "TABLET",
      dose_amount: medicine.dose,
      meal_slot: meal.toUpperCase(),
      meal_relation: relation,
      calculated_time: calculatedTime,
      current_stock: stock,
      refill_threshold: threshold,
      is_active: 1,
      created_at: now,
      updated_at: now,
    };

    setMedications((items) => [...items, medicine]);
    setFreq((schedule) => ({ ...schedule, [medicine.id]: medicine.days }));
    void insertRow("medication_schedules", "id", row).catch((error) => {
      console.error("Could not persist quick-added medication", error);
      flash(`Medication was added but could not be saved to the schedule: ${error.message}`);
    });
    return true;
  };
  const deleteMedication = (medicine) => {
    setMedications((items) => items.filter((item) => item.id !== medicine.id));
    startSnack("Deleted " + medicine.name, () => {
      setMedications((items) => [...items, medicine]);
    });
  };

  return {
    adherence, anchors, cForm, consult, consultState, deleteMedication, doses, emg, emgO, emptyMedForm,
    addQuickMedication, freq, mealCards, medEdit, medForm, medications, rawMedications, medSheet, openMedForm, saveMedication, saveConsultation,
    setCForm, setConsult, setConsultState, setEmg, setEmgO, setFreq, setMedicationFrequency, takeMedicationDose, setMedEdit, setMedForm,
    setMedications, replaceMedications, setMedSheet, setShift,
    setTaken, skippedDoses, setSkippedDoses, skipMedicationDose, setVf, setVitO, setVitals, replaceVitals, shift, taken, todayDoses, vf, rawVitals, vitals, vitO,
  };
};
