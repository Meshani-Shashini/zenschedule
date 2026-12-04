export const usePdfExport = ({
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
  const exportPdf = () => { try {
  const { sched, med, fin } = buildRows(); const W = 842, H = 595, M = 36, FS = 8, LH = 10, PD = 3;
  const lat = (v) => String(v ?? "").replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, "-").replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");
  const esc = (v) => lat(v).replace(/[\\()]/g, "\\$&");
  const pages = []; let cur, y; const newPage = () => { cur = []; pages.push(cur); y = H - M; };
  const wrap = (t, w) => { const mx = Math.max(1, Math.floor((w - 2 * PD) / (FS * 0.54))), out = []; let l = ""; for (const word of lat(t).split(/\s+/)) { let wd = word; while (wd.length > mx) { if (l) { out.push(l); l = ""; } out.push(wd.slice(0, mx)); wd = wd.slice(mx); } if (!wd) continue; if ((l ? l + " " + wd : wd).length > mx) { out.push(l); l = wd; } else l = l ? l + " " + wd : wd; } out.push(l); return out; };
  const text = (t, x, yy, f, sz) => cur.push("BT /" + f + " " + sz + " Tf " + x + " " + yy + " Td (" + esc(t) + ") Tj ET");
  const head = (t, sz) => { if (y - sz - 20 < M) newPage(); y -= sz + 4; text(t, M, y, "F2", sz); y -= 6; };
  const draw = (r, ws, hd, hr) => { const cells = r.map((c, i) => wrap(c, ws[i])), h = Math.max(...cells.map((c) => c.length)) * LH + 2 * PD; if (y - h < M) { newPage(); if (!hd) draw(hr, ws, true, hr); } let x = M; if (hd) cur.push("0.9 g " + M + " " + (y - h) + " " + ws.reduce((a, b) => a + b, 0) + " " + h + " re f 0 g"); ws.forEach((w, i) => { cur.push("0.6 G " + x + " " + (y - h) + " " + w + " " + h + " re S 0 G"); cells[i].forEach((ln, k) => text(ln, x + PD, y - PD - FS - k * LH + 2, hd ? "F2" : "F1", FS)); x += w; }); y -= h; };
  const table = (rows, ws) => rows.forEach((r, k) => draw(r, ws, k === 0, rows[0]));
  newPage(); head("ZenSchedule", 18);
  const nDone = sched.slice(1).filter((r) => r[7] === "Completed").length;
  text("Exported " + todayNow + " " + fmt(nowMin) + "   |   " + (sched.length - 1) + " tasks, " + nDone + " completed, " + (sched.length - 1 - nDone) + " pending", M, y, "F1", 9); y -= 6;
  head("Schedule and completion status", 12); table(sched, [40, 70, 150, 140, 62, 36, 48, 52, 62, 90]);
  y -= 10; head("Medical log", 12); table(med, [80, 50, 60, 36, 90, 60, 50, 150, 60, 134]);
  y -= 10; head("Monthly financial summary (" + monthKey + ")", 12); table(fin, [110, 200, 110, 100, 80]);
  pages.forEach((c, i) => { cur = c; text("Page " + (i + 1) + " of " + pages.length, W - M - 50, 18, "F1", 8); });
  let out = "%PDF-1.4\n"; const offs = [], add = (n, b) => { offs[n] = out.length; out += n + " 0 obj\n" + b + "\nendobj\n"; }, np = pages.length;
  add(1, "<< /Type /Catalog /Pages 2 0 R >>"); add(2, "<< /Type /Pages /Kids [" + pages.map((_, i) => 5 + 2 * i + " 0 R").join(" ") + "] /Count " + np + " >>");
  add(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"); add(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  pages.forEach((c, i) => { const st = c.join("\n"); add(5 + 2 * i, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + W + " " + H + "] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents " + (6 + 2 * i) + " 0 R >>"); add(6 + 2 * i, "<< /Length " + st.length + " >>\nstream\n" + st + "\nendstream"); });
  const xr = out.length, tot = 5 + 2 * np; out += "xref\n0 " + tot + "\n0000000000 65535 f \n" + offs.slice(1, tot).map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("") + "trailer\n<< /Size " + tot + " /Root 1 0 R >>\nstartxref\n" + xr + "\n%%EOF";
  const bytes = new Uint8Array(out.length); for (let k = 0; k < out.length; k++) bytes[k] = out.charCodeAt(k) & 255;
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })); a.download = "zenschedule-" + todayNow + ".pdf"; document.body.appendChild(a); a.click(); a.remove(); flash("PDF exported"); setExp(false);
  } catch (e) { console.error(e); flash("PDF export failed. Try Export CSV."); } };
  return { buildRows, exportCsv, exportPdf };
};
