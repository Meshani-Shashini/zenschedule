import { Chip } from "./Chip";
import { Err } from "./Err";
import { Sheet } from "./Sheet";

export const EditTaskSheet = ({ data, actions }) => {
  const { C, CATS, ed, edErrs, fmt, LIM, theme, todayNow } = data;
  const { openDeleteChoice, saveEdit, setEd } = actions;

  if (!ed) return null;

  return (
    <Sheet title={(ed.mode === "edit" ? "Edit " : "Reschedule ") + ed.item.id} onClose={() => setEd(null)}>
      {ed.mode === "edit" && <>
        <input maxLength={LIM.title} value={ed.title} onChange={(e) => setEd({ ...ed, title: e.target.value })} placeholder="Title" className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} />
        <Err m={edErrs.title} />
        <input maxLength={LIM.notes} value={ed.notes} onChange={(e) => setEd({ ...ed, notes: e.target.value })} placeholder="Notes" className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} />
        <Err m={edErrs.notes} />
        <div className="flex flex-wrap gap-1.5">{CATS.map((c) => <Chip key={c} on={ed.cat === c} onClick={() => setEd({ ...ed, cat: c })}>{c}</Chip>)}</div>
        <div className="flex gap-2">{["Low", "Medium", "High"].map((p) => <button key={p} onClick={() => setEd({ ...ed, pri: p })} className="flex-1 rounded-xl py-2 text-xs font-semibold" style={{ background: ed.pri === p ? (p === "High" ? C.red : p === "Medium" ? C.am : C.em) : C.card, color: ed.pri === p ? "#fff" : C.t2 }}>{p}</button>)}</div>
      </>}
      {ed.mode === "resched" && <p className="text-sm">{ed.title}</p>}
      <div className="flex gap-2"><Chip on={ed.sched} onClick={() => setEd({ ...ed, sched: true })}>Scheduled</Chip><Chip on={!ed.sched} onClick={() => setEd({ ...ed, sched: false })}>Backlog</Chip></div>
      {ed.sched && <div className="flex gap-2 items-center">
        <input type="date" value={ed.date} onChange={(e) => setEd({ ...ed, date: e.target.value || todayNow })} className="flex-1 min-w-0 rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1, colorScheme: theme === "light" ? "light" : "dark" }} />
        <select value={ed.hh} onChange={(e) => setEd({ ...ed, hh: e.target.value })} className="rounded-xl px-2 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }}>{Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0")).map((v) => <option key={v}>{v}</option>)}</select>
        <span style={{ color: C.t2 }}>:</span>
        <select value={ed.mm} onChange={(e) => setEd({ ...ed, mm: e.target.value })} className="rounded-xl px-2 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }}>{Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0")).map((v) => <option key={v}>{v}</option>)}</select>
      </div>}
      {ed.sched && <div className="space-y-1"><div className="flex items-center gap-2 flex-wrap"><span className="text-xs" style={{ color: C.t2 }}>Duration</span>{[15, 30, 60].map((v) => <Chip key={v} on={+ed.dur === v} onClick={() => setEd({ ...ed, dur: String(v) })}>{v === 60 ? "1h" : v + "m"}</Chip>)}<input type="number" min="1" max="720" inputMode="numeric" value={ed.dur} onChange={(e) => setEd({ ...ed, dur: e.target.value })} placeholder="min" aria-label="Duration in minutes" className="w-20 rounded-xl px-2 py-1.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} /></div><p className="text-xs tabular-nums" style={{ color: C.t2 }}>Ends at {fmt(+ed.hh * 60 + +ed.mm + (+ed.dur || 30))}{ed.dur === "" ? " (default 30 min)" : ""}</p></div>}
      <Err m={edErrs.dur} /><Err m={edErrs.date} /><Err m={edErrs.time} />
      <div className="grid grid-cols-2 gap-2"><button onClick={() => openDeleteChoice(ed.item)} aria-label={"Delete " + ed.item.title} className="w-full h-11 rounded-xl text-sm font-semibold" style={{ background: C.card, color: C.red }}>Delete</button><button disabled={Object.keys(edErrs).length > 0} onClick={saveEdit} className="w-full h-11 rounded-xl text-sm font-semibold disabled:opacity-40" style={{ background: C.blue }}>Save changes</button></div>
    </Sheet>
  );
};
