import { useEffect, useRef } from "react";
import { isoOf, parseDateS } from "../lib/dates";
import { deleteImage } from "../lib/imageStore";
import { p2 } from "../lib/time";
import { validate } from "../lib/validate";
import { repeatDates } from "../lib/repeat";

export const useTaskForm = ({
  tasks, recentTasks, allItems, nextTaskId, moveTaskBetween, startSnack, categories, shortcuts, cliTemplate, noteLimit, fmt, flash, today,
  dateFormat, timeStep, mCode, mDate, mDateS, mHH, mMM, mSched, mHeavy, mDur, mEndS,
  restS, restE, setMTitle, setMCode, setMDur, setMEndS, setMHeavy, setMPri, setMNotes,
  setMDate, setMDateS, setMHH, setMMM, setMNum, setCli, setBadge, preview, cli, selectedDate,
  toMin, mTitle, mNotes, mNum, mTried, mAlreadyDid, mPri, mAmt, mCur, mRate, mRem, mRemC,
  mRep, mRepM, mPay, mCredit, mRc, mRcId, baseCurrency, choreRe, isLocked, done, ed, extras,
  backlog, touched, create, setManual, setMTried, setMRem, setMRemC, setMPay, setMCredit,
  setMRepM, setMRc, setMRcId, setMRep, setDurCustom, setMAmt, setMRate, setMSched,
  setMAlreadyDid, setMKeys, setExtras, setBacklog, setDone, setTouched, setEd,
}) => {
  const draftInit = useRef(false);
  const inRest = (m) => (restS > restE ? m >= restS * 60 || m < restE * 60 : m >= restS * 60 && m < restE * 60);
  const homeClashes = (date, time, selfId) => { const o = tasks.filter((t) => t.cat === "Home" && t.id !== selfId && t.date === date && t.t != null && Math.abs(t.t - time) < 30), r = o.map((t) => "Overlaps with \u201c" + t.title + "\u201d at " + fmt(t.t)); if (inRest(time)) r.push("Falls within your rest period (" + p2(restS) + ":00\u2013" + p2(restE) + ":00)"); return r; };
  const mTime = +mHH * 60 + +mMM, mHomeWarn = mCode === "HM" && mSched ? homeClashes(mDate, mTime, null) : [];
  useEffect(() => { if (!draftInit.current) { draftInit.current = true; try { const d = JSON.parse(localStorage.getItem("zs_draft") || "null"); if (d && d.mDate) { setMDate(d.mDate); setMHH(d.mHH); setMMM(d.mMM); setMDur(d.mDur || ""); setMEndS(d.mEndS || ""); } } catch (e) {} return; } const t = setTimeout(() => { try { localStorage.setItem("zs_draft", JSON.stringify({ mDate, mHH, mMM, mDur, mEndS })); setBadge(true); setTimeout(() => setBadge(false), 2000); } catch (e) {} }, 400); return () => clearTimeout(t); }, [mDate, mHH, mMM, mDur, mEndS, today]);
  const minOpts = (cur) => [...new Set([...Array.from({ length: 60 / timeStep }, (_, i) => p2(i * timeStep)), cur])].sort();
  const applyTemplate = (t) => { setMTitle(t.title); setMCode(t.code); if (t.dur) { setMDur(String(t.dur)); setMEndS(""); } if (t.heavy !== undefined) setMHeavy(t.heavy); flash("Shortcut expanded: " + t.title + (t.dur ? " \u00b7 " + t.dur + " min" : "")); };
  const pickRecent = (title) => { const it = [...recentTasks].reverse().find((t) => t.title === title); setMTitle(title); if (!it) return; const k = Object.keys(categories).find((c) => categories[c] === it.cat); if (k) setMCode(k); if (it.dur) { setMDur(String(it.dur)); setMEndS(""); } if (it.pri) setMPri(it.pri); if (it.notes) setMNotes(String(it.notes).slice(0, noteLimit)); };
  const completeDate = () => { const d = mDateS.replace(/\D/g, ""), now = new Date(), Y = now.getFullYear(), M = p2(now.getMonth() + 1); let out = null; if (dateFormat === "DMY") { if (d.length === 2) out = d + "/" + M + "/" + Y; else if (d.length === 4) out = d.slice(0, 2) + "/" + d.slice(2) + "/" + Y; } else if (d.length === 2) out = Y + "/" + M + "/" + d; else if (d.length === 4 && !d.startsWith("20")) out = Y + "/" + d.slice(0, 2) + "/" + d.slice(2); if (out) { setMDateS(out); const iso = parseDateS(out, dateFormat); if (iso) setMDate(iso); } };
  const fillCli = (k, ref) => { setCli(cliTemplate(k)); setTimeout(() => { const el = ref.current; if (el) { el.focus(); el.setSelectionRange(1 + k.length, 1 + k.length + (shortcuts[k] || shortcuts.PT)[0].length); } }, 0); };
  const press = (k) => setMNum((v) => (k === "C" ? "" : k === "\u232b" ? v.slice(0, -1) : (v + k).slice(0, 8)));
  const burnout = mCode === "FN" && mHeavy && (() => { const dN = (d) => Math.round(new Date(d + "T00:00:00") / 864e5), all = [...tasks.filter((t) => t.cat === "Fitness" && t.heavy && t.date).map((t) => dN(t.date)), dN(mDate)], x = dN(mDate); if (all.filter((d) => d === x).length > 3) return true; for (let st = x - 6; st <= x; st++) if (all.filter((d) => d >= st && d <= st + 6).length > 3) return true; return false; })();

  const hhmmToMin = (str) => { const [h, mi] = String(str).split(":"); return +h * 60 + +mi; };
  const defDur = 30, durEff = mEndS ? hhmmToMin(mEndS) - mTime : +mDur || defDur, endEff = mTime + durEff;
  const dfErr = parseDateS(mDateS, dateFormat) ? "" : mDateS.length < 10 ? "Enter the date as DD/MM/YYYY" : "That date doesn't exist. Use DD/MM/YYYY";
  const hasEnd = mSched;
  const endErr = hasEnd ? (durEff <= 0 ? "End time can't be earlier than the start time" : endEff >= 1440 ? "End time must be before 24:00. Shorten the duration or start earlier" : "") : "";
  const durErr = mCode === "FN" && durEff > 0 ? (durEff < 5 ? "Workout duration must be at least 5 minutes" : durEff > 180 ? "Workout duration can't exceed 3 hours (180 min)" : "") : "";
  const vctx = (id, orig) => { const n = new Date(); return { today: isoOf(n), nowMin: n.getHours() * 60 + n.getMinutes(), items: allItems, id, orig }; };
  const cliBase = () => preview ? validate(preview.cat, { title: preview.title, date: preview.date || selectedDate, time: toMin(preview.time) }, vctx(null)) : (cli || "").trim() ? validate("Personal", { title: (cli || "").trim(), date: selectedDate }, vctx(null)) : {};
  const cliCheck = () => { const e = cliBase(); if (preview && preview.time && toMin(preview.time) == null) e.time = "Time must be a valid HH:MM (00:00 to 23:59)";
    if (preview && preview.dateBad) e.date = "Date must be DDMMMYY, e.g. 14oct26";
    if (preview && preview.dur !== undefined && (preview.dur < 1 || preview.dur > 720)) e.dur = "Duration must be 1 to 720 minutes";
    if (preview && preview.prBad) e.pr = "Priority must be High, Medium or Low";
    if (preview && preview.notes && preview.notes.length > noteLimit) e.notes = "Notes are too long (max " + noteLimit + " characters)";
    return e; };
  const cliErrs = cliCheck();
  const runCli = () => {
    const first = Object.values(cliCheck())[0];
    if (first) { flash(first); return false; }
    if (preview) create({ code: preview.code, title: preview.title, notes: preview.notes || "", date: preview.date, time: toMin(preview.time), pri: preview.pr, extra: preview.dur > 0 ? { dur: preview.dur } : {} });
    else if (cli.trim()) create({ code: "PT", title: cli.trim() });
    else return false;
    setCli(""); return true;
  };
  const mData = { title: mTitle, notes: mNotes, date: mDate, time: mSched ? +mHH * 60 + +mMM : null, qty: mNum };
  const mAll = validate(categories[mCode], mData, vctx(null));
  const mErrs = mTried ? mAll : { date: mAll.date, time: mAll.time, ...(mTitle ? { title: mAll.title } : {}), ...(mNotes ? { notes: mAll.notes } : {}), ...(mNum ? { qty: mAll.qty } : {}) };
  const mBlocked = mTried ? Object.keys(mAll).length > 0 : !!(mAll.date || mAll.time);
  const edErrs = ed ? { ...validate(ed.cat, { title: ed.title, notes: ed.notes, date: ed.date, time: ed.sched ? +ed.hh * 60 + +ed.mm : null }, vctx(ed.item.id, { date: ed.item.date, t: ed.item.t })), ...(ed.sched && ed.dur !== "" && !(+ed.dur >= 1 && +ed.dur <= 720) ? { dur: "Duration must be 1 to 720 minutes" } : {}) } : {};
  const confirmManual = () => {
    setMTried(true);
    if (Object.keys(validate(categories[mCode], mData, vctx(null))).length) return;
    if (dfErr || endErr || durErr) { flash(dfErr || endErr || durErr); return; }
    if (mCode === "FI" && +mAmt > 0 && mCur !== baseCurrency && !(+mRate > 0)) { flash("Enter the exchange rate for " + mCur); return; }
    const remV = mRem === "default" ? undefined : mRem === "custom" ? +mRemC || undefined : +mRem;
    const repN = !mAlreadyDid && mCode === "HM" && mSched && choreRe.test(mTitle) ? (mRep === "daily" ? 7 : mRep === "weekly" ? 4 : 1) : 1;
    const receiptWillBeSaved = mCode === "FI" && +mAmt > 0 && !(mRepM && mSched && !mAlreadyDid);
    if (burnout) setTimeout(() => flash("Consider adding a rest day to avoid over-exertion"), 1800);
    if (mCode === "FI" && mRepM && mSched && !mAlreadyDid) { const dates = repeatDates(mDate, "monthly", 6), ex = { ...(remV ? { rem: remV } : {}), ...(+mAmt > 0 ? { amt: +mAmt, cur: mCur, rate: mCur === baseCurrency ? 1 : +mRate, pay: "Pending", credit: mCredit } : {}) }; const seriesId = "SR-" + Date.now().toString(36); setExtras((e) => { const created = []; for (let k = 0; k < 6; k++) { const id = nextTaskId("FI", created); created.push({ id, cat: "Finance", title: mTitle.trim(), notes: mNotes.trim(), t: mTime, flex: false, date: dates[k], pri: mPri, seriesId, ...ex }); } return [...e, ...created]; }); flash("6 monthly bills scheduled"); } else if (repN > 1) { const dates = repeatDates(mDate, mRep, repN), seriesId = "SR-" + Date.now().toString(36); setExtras((e) => { const created = []; for (let k = 0; k < repN; k++) { const id = nextTaskId("HM", created); created.push({ id, cat: "Home", title: mTitle.trim(), notes: mNotes.trim(), t: mTime, flex: false, date: dates[k], pri: mPri, seriesId, ...(remV ? { rem: remV } : {}) }); } return [...e, ...created]; }); flash(repN + " " + mRep + " chores scheduled"); } else
    create({ code: mCode, title: mTitle.trim(), notes: [mNotes.trim(), mNum && "Qty " + mNum].filter(Boolean).join(" \u00b7 "), date: mDate, time: mSched ? +mHH * 60 + +mMM : null, pri: mPri, completed: mAlreadyDid, extra: { ...(remV ? { rem: remV } : {}), ...(mCode === "FN" ? { dur: durEff, heavy: mHeavy } : mSched ? { dur: durEff } : {}), ...(mCode === "FI" && +mAmt > 0 ? { amt: +mAmt, cur: mCur, rate: mCur === baseCurrency ? 1 : +mRate, pay: mPay, credit: mCredit, ...(mRcId ? { receiptId: mRcId } : mRc ? { rcpt: mRc } : {}) } : {}) } });
    if (!receiptWillBeSaved && mRcId) deleteImage(mRcId);
    setManual(false); setMRem("default"); setMRemC(""); setMPay("Pending"); setMCredit(false); setMRepM(false); setMRc(""); setMRcId(""); setMRep("once"); setMDur(""); setMEndS(""); setDurCustom(false); try { localStorage.removeItem("zs_draft"); } catch (e) {} setMHeavy(true); setMAmt(""); setMRate(""); setMTitle(""); setMNotes(""); setMNum(""); setMCode("PT"); setMPri("Medium"); setMSched(true); setMAlreadyDid(false); setMKeys(false); setMDate(today); setMTried(false);
  };
  const openEd = (item, mode) => {
    if (isLocked(item.id) && !confirm("Unlock this past completed item and edit it?")) return;
    if (isLocked(item.id)) setDone((d) => { const n = { ...d }; delete n[item.id]; return n; });
    setEd({ item, mode, title: item.title, notes: item.notes || "", cat: item.cat, pri: item.pri || "Medium", date: item.date || today, hh: item.t != null ? fmt(item.t).slice(0, 2) : "09", mm: item.t != null ? String(Math.floor(+fmt(item.t).slice(3) / 5) * 5).padStart(2, "0") : "00", sched: item.t != null || mode === "resched", dur: item.dur ? String(item.dur) : "" });
  };
  const saveEdit = () => {
    const { item, title, notes, cat, pri, date, hh, mm, sched, dur } = ed;
    const errs = Object.values(edErrs);
    if (errs.length) { flash(errs[0]); return; }
    const moved = sched && (+hh * 60 + +mm !== item.t || (date || today) !== item.date);
    if (moved && done[item.id]) setDone((d) => { const x = { ...d }; delete x[item.id]; return x; });
    setTouched((x) => (x.includes(item.id) ? x : [...x, item.id]));
    const n = { ...item, title: title.trim(), notes, cat, pri, date };
    if (sched && +dur > 0) n.dur = +dur; else delete n.dur;
    const isTask = item.t != null;
    if (sched) {
      n.t = +hh * 60 + +mm; n.flex = false; n.date = date || today;
    } else {
      delete n.t; delete n.flex;
    }
    if (sched !== isTask) {
      moveTaskBetween(item.id, sched ? "extras" : "backlog", n);
      startSnack("Moved " + item.title, () => moveTaskBetween(item.id, isTask ? "extras" : "backlog", item));
    } else if (sched) setExtras((items) => items.map((current) => current.id === item.id ? n : current));
    else setBacklog((items) => items.map((current) => current.id === item.id ? n : current));
    setEd(null); flash(item.id + (sched ? " scheduled for " + n.date + " " + fmt(n.t) : " moved to backlog"));
  };

  return {
    applyTemplate, pickRecent, completeDate, fillCli, press, minOpts, homeClashes, mTime, mHomeWarn, burnout,
    defDur, durEff, dfErr, endErr, durErr, cliErrs, mErrs, mBlocked, edErrs,
    confirmManual, runCli, openEd, saveEdit,
  };
};
