export const useDataExport = ({
  tasks, backlog, done, skipped, todayNow, nowMin, fmt, baseCur, isPaid, fRows,
  totInc, totExp, monthKey, net, budget, doses, DAYS, freq, taken, consultState,
  taskStatus, flash, setExp,
}) => {
  const buildRows = () => ({
    sched: [["ID", "Category", "Title", "Notes", "Date", "Time", "Priority", "Status", "Completed on", "Amount (base)"], ...[...tasks, ...backlog].map((t) => {
      const status = taskStatus(t, done, skipped, { today: todayNow, nowMin });
      return [t.id, t.cat, t.title, t.notes || "", t.date || "", t.t != null ? fmt(t.t) : "", t.pri || "", status, done[t.id] || "", t.amt != null ? baseCur + " " + (t.amt * (t.rate || 1)).toFixed(2) + (t.cur !== baseCur ? " (" + t.cur + " " + t.amt + " @ " + t.rate + ")" : "") + " \u00b7 " + (isPaid(t) ? "Paid" : "Pending") : ""];
    })],
    fin: [["Type", "Name", "Amount (" + baseCur + ")", "Payment", "Month"], ...fRows.map((r) => [r.inc ? "Income" : "Expense", r.name, r.amt.toFixed(2), r.credit ? "Credit" : "", monthKey]), ["Total income", "", totInc.toFixed(2), "", monthKey], ["Total expenses", "", totExp.toFixed(2), "", monthKey], ["Net balance", "", net.toFixed(2), "", monthKey], ["Monthly budget", "", budget.toFixed(2), Math.round((totExp / (budget || 1)) * 100) + "% used", monthKey]],
    med: [["Medication", "Dose", "Meal", "Time", "Days", "Supply", "Fasting lab", "Doses taken (dates)", "Consult follow-up", "Consult note"], ...doses.map((m) => [m.name, m.dose, m.meal, fmt(m.at), DAYS.filter((d, i) => (freq[m.id] || m.days)[i]).join("/"), m.day + "/" + m.total + " days (" + Math.max(0, m.total - m.day) + " left)", m.fasting ? "Yes" : "No", Object.keys(taken).filter((k) => k.startsWith(m.id + "|")).map((k) => k.split("|")[1]).join(" "), consultState[m.id] ? (consultState[m.id].follow ? "Yes" : "No") : "", (consultState[m.id] && consultState[m.id].note) || ""])],
  });
  const exportCsv = () => { const { sched, med, fin } = buildRows(); const q = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"'; const txt = ["SCHEDULE", ...sched.map((r) => r.map(q).join(",")), "", "MEDICAL LOG", ...med.map((r) => r.map(q).join(",")), "", "MONTHLY FINANCIAL SUMMARY", ...fin.map((r) => r.map(q).join(","))].join("\n"); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\uFEFF" + txt], { type: "text/csv" })); a.download = "zenschedule-" + todayNow + ".csv"; document.body.appendChild(a); a.click(); a.remove(); flash("CSV exported"); setExp(false); };
  return { buildRows, exportCsv };
};
