import { Bar } from "../components/Bar";
import { Card } from "../components/Card";

export const Health = ({ data, actions }) => {
  const {
    C,
    DAYS,
    anchors,
    consultState,
    doses,
    freq,
    mealCards,
    medications,
    medicationRefillNeeded,
    off,
    selDate,
    taken,
    todayDoses,
    todayNow,
    fmt,
  } = data;
  const {
    Bell,
    Droplet,
    Minus,
    Plus,
    deleteMedication,
    openMedForm,
    setCForm,
    setConsult,
    setFreq,
    setOff,
    setShift,
    setTaken,
  } = actions;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div><p className="text-sm font-semibold">Medications</p><p className="text-xs" style={{ color: C.t2 }}>{medications.length} saved</p></div>
        <button onClick={() => openMedForm()} aria-label="Add medication" className="h-11 rounded-xl px-4 text-sm font-semibold flex items-center gap-2" style={{ background: C.blue, color: "#fff" }}><Plus size={16} />Add medication</button>
      </div>
      {todayDoses.length > 0 && !off.Health && (
        <Card>
          <div className="flex justify-between items-center">
            <div><p className="text-sm font-semibold">Breakfast anchor</p><p className="text-xs" style={{ color: C.t2 }}>Every dose time follows this</p></div>
            <div className="flex items-center gap-3">
              <button onClick={() => setShift((value) => value - 15)} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: C.line }}><Minus size={16} /></button>
              <span className="text-xl font-semibold tabular-nums w-16 text-center">{fmt(anchors.Breakfast)}</span>
              <button onClick={() => setShift((value) => value + 15)} className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: C.line }}><Plus size={16} /></button>
            </div>
          </div>
          <div className="grid gap-2 mt-3 text-center" style={{ gridTemplateColumns: "repeat(" + mealCards.length + ", 1fr)" }}>
            {mealCards.map(({ n }) => <div key={n}><p className="text-[10px]" style={{ color: C.t3 }}>{n}</p><p className="text-xs tabular-nums">{fmt(anchors[n])}</p></div>)}
          </div>
        </Card>
      )}
      {off.Health && <Card className="text-center space-y-2"><p className="text-sm" style={{ color: C.t2 }}>Health is hidden.</p><button onClick={() => setOff({ ...off, Health: false })} className="rounded-xl px-4 py-2 text-sm font-semibold" style={{ background: C.blue }}>Show Health</button></Card>}
      {!off.Health && doses.map((medication) => (
        <Card key={medication.id} className="space-y-3">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-semibold">{medication.name} <span style={{ color: C.t2 }}>{medication.dose}</span></p>
              <p className="text-xs inline-flex items-center gap-1" style={{ color: C.t2 }}><Bell size={11} color={C.am} />{medication.meal} {"\u00b7"} alert {fmt(medication.at - 30)}</p>
            </div>
            <span className="text-lg font-semibold tabular-nums" style={{ color: C.blue }}>{fmt(medication.at)}</span>
          </div>
          <div className="flex gap-1">
            {DAYS.map((day, index) => {
              const schedule = freq[medication.id] || medication.days;
              return <button key={day} onClick={() => setFreq((current) => { const next = [...(current[medication.id] || medication.days)]; next[index] = next[index] ? 0 : 1; return { ...current, [medication.id]: next }; })} className="flex-1 h-11 rounded-lg text-[11px] font-medium" style={{ background: schedule[index] ? C.blue : C.line, color: schedule[index] ? "#fff" : C.t2 }}>{day}</button>;
            })}
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1" style={{ color: C.t2 }}><span>Day {medication.day}/{medication.total}</span><span>{Math.max(0, medication.total - medication.day)} left</span></div>
            <Bar pct={medication.total ? (medication.day / medication.total) * 100 : 0} color={medicationRefillNeeded(medication) ? C.am : C.em} />
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            {medication.fasting && <span className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-full" style={{ background: "#F59E0B22", color: C.am }}><Droplet size={11} />Fasting lab required</span>}
            {medicationRefillNeeded(medication) && <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: "#EF444422", color: C.red }}>Low stock · refill soon</span>}
            {consultState[medication.id] && <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: "#10B98122", color: C.em }}>Consult saved{consultState[medication.id].follow ? " · follow-up" : ""}</span>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => openMedForm(medication)} aria-label={"Edit " + medication.name} className="h-11 rounded-xl text-sm font-semibold" style={{ background: C.card, color: C.blue }}>Edit</button>
            <button onClick={() => deleteMedication(medication)} aria-label={"Delete " + medication.name} className="h-11 rounded-xl text-sm font-semibold" style={{ background: C.card, color: C.red }}>Delete</button>
          </div>
          {selDate === todayNow && <button onClick={() => setTaken((current) => { const next = { ...current }, key = medication.id + "|" + todayNow; if (next[key]) delete next[key]; else next[key] = 1; return next; })} className="w-full rounded-xl py-2 text-sm font-semibold" style={{ background: taken[medication.id + "|" + todayNow] ? C.em : C.line, color: taken[medication.id + "|" + todayNow] ? "#fff" : C.t1 }}>{taken[medication.id + "|" + todayNow] ? "Taken today ✓ (tap to undo)" : "Mark as taken"}</button>}
          {medicationRefillNeeded(medication) && <button onClick={() => { setConsult(medication); setCForm({ follow: null, note: "" }); }} className="w-full rounded-xl py-2.5 text-sm font-semibold border" style={{ borderColor: C.am, color: C.am }}>Simulate prescription refill</button>}
        </Card>
      ))}
    </div>
  );
};
