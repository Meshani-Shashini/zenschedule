import { useMemo, useState } from "react";
import { addDays } from "../lib/dates";
import { createDeviceScopedId } from "../lib/deviceIds";
import { medicationRefillNeeded, migrateMedications } from "../lib/medications";

export const useHealth = ({ saved, selectedDate, today, meals, days, flash, startSnack }) => {
  const [shift, setShift] = useState(saved.shift || 0);
  const [medications, setMedications] = useState(() => migrateMedications(saved.medications, []));
  const [freq, setFreq] = useState(() => saved.freq || {});
  const [consult, setConsult] = useState(null);
  const [consultState, setConsultState] = useState(saved.consultState || {});
  const [cForm, setCForm] = useState({ follow: null, note: "" });
  const [emg, setEmg] = useState(saved.emg || {});
  const [vitals, setVitals] = useState(saved.vitals || []);
  const [vf, setVf] = useState({ type: "Blood pressure", val: "" });
  const [emgO, setEmgO] = useState(false);
  const [vitO, setVitO] = useState(false);
  const [taken, setTaken] = useState(saved.taken || {});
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
  const saveMedication = () => {
    if (!medForm.name.trim()) { flash("Medication name is required"); return; }
    const total = Math.max(0, Math.floor(+medForm.total || 0));
    const day = Math.min(total, Math.max(0, Math.floor(+medForm.day || 0)));
    const medicine = {
      id: medEdit || createDeviceScopedId("med-"),
      name: medForm.name.trim().slice(0, 60),
      dose: medForm.dose.trim().slice(0, 30),
      meal: medForm.meal,
      off: Number.isFinite(+medForm.off) ? Math.floor(+medForm.off) : 0,
      days: medForm.days.map((value) => value ? 1 : 0),
      total,
      day,
      fasting: !!medForm.fasting,
    };
    if (medEdit) setMedications((items) => items.map((item) => item.id === medEdit ? medicine : item));
    else setMedications((items) => [...items, medicine]);
    setFreq((schedule) => ({ ...schedule, [medicine.id]: medicine.days }));
    setMedSheet(false);
    setMedEdit(null);
    setMedForm(emptyMedForm());
    flash(medEdit ? "Medication updated" : "Medication added");
  };
  const deleteMedication = (medicine) => {
    setMedications((items) => items.filter((item) => item.id !== medicine.id));
    setFreq((schedule) => { const next = { ...schedule }; delete next[medicine.id]; return next; });
    setTaken((records) => {
      const next = { ...records };
      Object.keys(next).forEach((key) => { if (key.startsWith(medicine.id + "|")) delete next[key]; });
      return next;
    });
    startSnack("Deleted " + medicine.name, () => {
      setMedications((items) => [...items, medicine]);
      setFreq((schedule) => ({ ...schedule, [medicine.id]: medicine.days }));
    });
  };

  return {
    adherence, anchors, cForm, consult, consultState, deleteMedication, doses, emg, emgO, emptyMedForm,
    freq, mealCards, medEdit, medForm, medications, medSheet, openMedForm, saveMedication, setCForm,
    setConsult, setConsultState, setEmg, setEmgO, setFreq, setMedEdit, setMedForm, setMedications, setMedSheet, setShift,
    setTaken, setVf, setVitO, setVitals, shift, taken, todayDoses, vf, vitals, vitO,
  };
};
