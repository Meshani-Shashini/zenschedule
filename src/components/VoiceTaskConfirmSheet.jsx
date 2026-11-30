import { Card } from "./Card";
import { Sheet } from "./Sheet";

export const VoiceTaskConfirmSheet = ({ task, codeNames, fallbackDate, baseCurrency, exchangeRate, setExchangeRate, formatTime, onClose, onEdit, onSave }) => (
  <Sheet title="Confirm voice task" onClose={onClose}>
    <p className="text-xs" style={{ color: "var(--t2)" }}>Heard: {"\u201c"}{task.heard}{"\u201d"}</p>
    <Card className="space-y-1.5 text-sm">
      {[["Title", task.title], ["Description", task.notes || "\u2014"], ["Category", codeNames[task.code]], ["Date", task.date || fallbackDate], ["Time", task.time != null ? formatTime(task.time) : "\u2014"], ...(task.amt != null ? [["Amount", task.cur + " " + task.amt.toLocaleString()]] : [])].map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4"><span style={{ color: "var(--t2)" }}>{label}</span><span className="text-right">{value}</span></div>
      ))}
    </Card>
    {task.amt != null && task.cur !== baseCurrency && <input type="number" min="0" inputMode="decimal" value={exchangeRate} onChange={(event) => setExchangeRate(event.target.value)} placeholder={"Exchange rate: 1 " + task.cur + " = ? " + baseCurrency} className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: "var(--card)", color: "var(--t1)" }} />}
    <div className="grid grid-cols-2 gap-2">
      <button onClick={onEdit} className="rounded-xl py-3 text-sm font-semibold" style={{ background: "var(--card)", color: "var(--t1)" }}>Edit</button>
      <button onClick={onSave} className="rounded-xl py-3 text-sm font-semibold" style={{ background: "var(--blue)", color: "#fff" }}>Save task</button>
    </div>
  </Sheet>
);
