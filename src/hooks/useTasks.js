import { useEffect, useMemo, useState } from "react";
import { isoOf } from "../lib/dates";
import { p2 } from "../lib/time";
import { byPriority } from "../lib/priority";
import { nextId } from "../lib/parse";
import { useTombstoned } from "./useTombstoned";

const PRIORITY = { High: 0, Medium: 1, Low: 2 };
const isoToDateInput = (iso) => {
  const [year, month, day] = iso.split("-");
  return day + "/" + month + "/" + year;
};

export const useTasks = ({ saved, selectedDate, categories, formatTime, parseCommand, defaultCurrency }) => {
  const [done, setDone] = useState(() => saved.done || {});
  const extrasCollection = useTombstoned(saved.extras || []);
  const backlogCollection = useTombstoned(saved.backlog || []);
  const { items: extras, rawItems: rawExtras, set: setExtras, replace: replaceExtras } = extrasCollection;
  const { items: backlog, rawItems: rawBacklog, set: setBacklog, replace: replaceBacklog } = backlogCollection;
  const [cli, setCli] = useState("");
  const [aCat, setACat] = useState(null);
  const [area, setArea] = useState(null);
  const [drawer, setDrawer] = useState(true);
  const [manual, setManual] = useState(false);
  const [mCode, setMCode] = useState("PT");
  const [mTitle, setMTitle] = useState("");
  const [mNum, setMNum] = useState("");
  const [mNotes, setMNotes] = useState("");
  const [mDate, setMDate] = useState(() => isoOf(new Date()));
  const [mHH, setMHH] = useState(() => p2(new Date().getHours()));
  const [mMM, setMMM] = useState(() => p2(new Date().getMinutes()));
  const [mPri, setMPri] = useState("Medium");
  const [sortPri, setSortPri] = useState(() => localStorage.getItem("zs_sortpri") !== "0");
  const [priSheet, setPriSheet] = useState(null);
  const [mSched, setMSched] = useState(true);
  const [mAlreadyDid, setMAlreadyDid] = useState(false);
  const [mKeys, setMKeys] = useState(false);
  const [q, setQ] = useState("");
  const [sortBy, setSortBy] = useState("time");
  const [compact, setCompact] = useState(!!saved.compact);
  const [ed, setEd] = useState(null);
  const [off, setOff] = useState(saved.off || {});
  const [secs, setSecs] = useState(false);
  const [touched, setTouched] = useState(saved.touched || []);
  const [skipped, setSkipped] = useState(saved.skipped || {});
  const [mEndS, setMEndS] = useState("");
  const [mDateS, setMDateS] = useState(() => isoToDateInput(isoOf(new Date())));
  const [durCustom, setDurCustom] = useState(false);
  const [badge, setBadge] = useState(false);
  const [deleteChoice, setDeleteChoice] = useState(null);
  const [mPay, setMPay] = useState("Pending");
  const [mDur, setMDur] = useState("");
  const [mHeavy, setMHeavy] = useState(true);
  const [mRep, setMRep] = useState("once");
  const [mRem, setMRem] = useState("default");
  const [mRemC, setMRemC] = useState("");
  const [mAmt, setMAmt] = useState("");
  const [mCur, setMCur] = useState(defaultCurrency);
  const [mRate, setMRate] = useState("");
  const [mMode, setMMode] = useState("form");
  const [mTried, setMTried] = useState(false);
  const [vp, setVp] = useState(null);
  const [mRepM, setMRepM] = useState(false);
  const [openB, setOpenB] = useState(null);

  useEffect(() => {
    try { localStorage.setItem("zs_sortpri", sortPri ? "1" : "0"); } catch (e) {}
  }, [sortPri]);
  useEffect(() => { setMEndS(""); }, [mCode]);

  const tasks = useMemo(() => [...extras].sort((a, b) => a.t - b.t), [extras]);
  const allItems = [...tasks, ...backlog];
  const nextTaskId = (code, pending = []) => nextId(code, [...rawExtras, ...rawBacklog, ...pending]);
  const todayTasks = useMemo(
    () => tasks.filter((task) => task.date === selectedDate && !off[task.cat])
      .sort(sortPri ? byPriority : (a, b) => a.t - b.t),
    [tasks, off, selectedDate, sortPri],
  );
  const vBacklog = useMemo(() => backlog.filter((item) => !off[item.cat]), [backlog, off]);
  const agendaCats = useMemo(
    () => categories.map((category) => [
      category,
      todayTasks.filter((task) => task.cat === category && !done[task.id] && !skipped[task.id]).length,
      todayTasks.filter((task) => task.cat === category).length,
    ]).filter((entry) => entry[2]),
    [categories, todayTasks, done, skipped],
  );
  const selCat = agendaCats.some((entry) => entry[0] === aCat) ? aCat : null;
  const shown = todayTasks.filter((task) => !selCat || task.cat === selCat);
  const agendaDates = [...new Set(shown.map((task) => task.date))].sort();
  const areaTiles = useMemo(
    () => categories.map((category) => [category, allItems.filter((task) => task.cat === category).length])
      .filter((entry) => entry[1] && !off[entry[0]]),
    [categories, tasks, backlog, off],
  );
  const selArea = areaTiles.some((entry) => entry[0] === area) ? area : null;
  const areaList = useMemo(() => {
    const search = q.trim().toLowerCase();
    const taskKey = (task) => (task.t != null ? task.date + formatTime(task.t) : "9999");
    const compare = {
      time: (a, b) => taskKey(a).localeCompare(taskKey(b)),
      priority: (a, b) => PRIORITY[a.pri || "Medium"] - PRIORITY[b.pri || "Medium"] || taskKey(a).localeCompare(taskKey(b)),
      category: (a, b) => a.cat.localeCompare(b.cat) || taskKey(a).localeCompare(taskKey(b)),
    }[sortBy];
    return [...tasks, ...backlog]
      .filter((task) => !off[task.cat] && (!selArea || task.cat === selArea) &&
        (!search || task.title.toLowerCase().includes(search) || task.id.toLowerCase().includes(search)))
      .sort(compare);
  }, [tasks, backlog, selArea, q, sortBy, off, formatTime]);
  const parsedPreview = parseCommand(cli, allItems);
  const preview = parsedPreview
    ? { ...parsedPreview, id: nextTaskId(parsedPreview.code) }
    : parsedPreview;

  return {
    aCat, agendaCats, agendaDates, allItems, area, areaList, areaTiles, backlog, rawBacklog, badge, compact, deleteChoice,
    done, drawer, durCustom, ed, extras, rawExtras, mAlreadyDid, mAmt, mCode, mCur, mDate, mDateS, mDur, mEndS, mHeavy,
    mHH, mKeys, mMM, mMode, mNotes, mNum, mPri, mRate, mRem, mRemC, mRep, mRepM, mSched, mTitle, mTried,
    manual, mPay, off, openB, preview, priSheet, q, secs, selArea, selCat, shown, skipped, sortBy, sortPri,
    tasks, todayTasks, touched, vBacklog, vp, cli, nextTaskId,
    setACat, setArea, setBacklog, replaceBacklog, setBadge, setCompact, setDeleteChoice, setDone, setDrawer, setDurCustom,
    setEd, setExtras, replaceExtras, setMAlreadyDid, setMAmt, setMCode, setMCur, setMDate, setMDateS, setMDur, setMEndS,
    setMHeavy, setMHH, setMKeys, setMMM, setMMode, setMNotes, setMNum, setMPay, setMPri, setMRate, setMRem,
    setMRemC, setMRep, setMRepM, setMSched, setMTitle, setMTried, setManual, setOff, setOpenB, setPriSheet,
    setQ, setSecs, setSkipped, setSortBy, setSortPri, setTouched, setVP: setVp, setCli, setVp,
  };
};
