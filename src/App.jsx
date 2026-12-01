import React, { useState, useMemo, useEffect, useRef } from "react";
import { Agenda as AgendaView } from "./views/Agenda";
import { AreaControls, Areas as AreasView } from "./views/Areas";
import { Cli as CliView } from "./views/Cli";
import { Health as HealthView } from "./views/Health";
import { SettingsView as SettingsViewComponent } from "./views/SettingsView";
import { fmt, maskDate, p2, parseTimeS } from "./lib/time";
import { addDays, addMon, isoOf, parseDateS, streakOf } from "./lib/dates";
import { nextId, parse, parseNotifArgs } from "./lib/parse";
import { byPriority } from "./lib/priority";
import { baseAmt } from "./lib/finance";
import { migrate } from "./lib/storage";
import { medicationRefillNeeded, migrateMedications } from "./lib/medications";
import { removeTaskTargets, taskSeriesTargets } from "./lib/taskDelete";
import { taskStatus, taskStatusCounts } from "./lib/taskStatus";
import { missedRemindersBetween, showReminderNotification, syncNotificationTriggers } from "./lib/reminders";
import { validate } from "./lib/validate";
import { inWH, whSpan, whStats } from "./lib/workingHours";
import { parseVoice } from "./lib/voice";
import { PinPad } from "./components/PinPad";
import { DeleteSeriesSheet } from "./components/DeleteSeriesSheet";
import { EditTaskSheet } from "./components/EditTaskSheet";
import { ScanSheet } from "./components/ScanSheet";
import { EmergencySheet } from "./components/EmergencySheet";
import { VitalsSheet } from "./components/VitalsSheet";
import { HistorySheet } from "./components/HistorySheet";
import { ChecklistSheet } from "./components/ChecklistSheet";
import { HabitsGoalsSheet } from "./components/HabitsGoalsSheet";
import { NotificationsSheet } from "./components/NotificationsSheet";
import { DriveBackupSheet } from "./components/DriveBackupSheet";
import { MedicationSheet } from "./components/MedicationSheet";
import { MissedRemindersSheet } from "./components/MissedRemindersSheet";
import { MicrophoneHelpSheet } from "./components/MicrophoneHelpSheet";
import { VoiceTaskConfirmSheet } from "./components/VoiceTaskConfirmSheet";
import { TaskPrioritySheet } from "./components/TaskPrioritySheet";
import { loadTesseract } from "./lib/ocr";
import { loadGoogleIdentity } from "./lib/drive";
import { useSecurity } from "./hooks/useSecurity";
import { useHealth } from "./hooks/useHealth";
import { useNotifications } from "./hooks/useNotifications";
import { useFinance } from "./hooks/useFinance";
import { useTasks } from "./hooks/useTasks";
import { useAppUpdate } from "./hooks/useAppUpdate";
import { Card } from "./components/Card";
import { Badge } from "./components/Badge";
import { Button } from "./components/Button";
import { Chip } from "./components/Chip";
import { IconButton } from "./components/IconButton";
import { OverflowMenu } from "./components/OverflowMenu";
import { Empty } from "./components/Empty";
import { Bar } from "./components/Bar";
import { Err } from "./components/Err";
import { Sheet } from "./components/Sheet";
import { Accordion } from "./components/Accordion";
import { ListRow } from "./components/ListRow";
import { SegmentedControl } from "./components/SegmentedControl";
import { TaskRow } from "./components/TaskRow";
import { Toggle } from "./components/Toggle";
import { Dash as DashboardView } from "./views/Dash";
import { ChartsView as ChartsViewComponent } from "./views/ChartsView";
import { ReportsView as ReportsViewComponent } from "./views/ReportsView";
import {
  ArrowUpDown,
  Briefcase,
  CheckCircle2,
  Clock,
  Dumbbell,
  Film,
  History,
  Home as HomeIcon,
  Info,
  Menu,
  ShoppingBag,
  User,
  Users,
  Volume2,
  Wallet,
  Wrench,
  Zap,
} from "lucide-react";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarClock,
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cloud,
  Delete,
  Download,
  Droplet,
  Eye,
  EyeOff,
  FileText,
  Gear,
  HeartPulse,
  LayoutDashboard,
  LayoutGrid,
  List,
  Mic,
  Minus,
  Moon,
  Pencil,
  Plus,
  Search,
  Settings,
  Sun,
  Terminal,
  WifiOff,
  X,
} from "./components/icons";

const C = { bg: "var(--bg)", card: "var(--card)", line: "var(--line)", blue: "var(--blue)", em: "var(--em)", am: "var(--am)", red: "var(--red)", t1: "var(--t1)", t2: "var(--t2)", t3: "var(--t3)", deep: "var(--deep)" };
const CATS = ["Personal", "Official", "Health", "Fitness", "Home", "Finance", "Maintenance", "Entertainment"];
const CODES = { PT: "Personal", PS: "Personal", OT: "Official", OM: "Official", HC: "Health", FN: "Fitness", HM: "Home", FI: "Finance", MT: "Maintenance", EN: "Entertainment" };
const CODE_NAMES = { PT: "Personal task", PS: "Personal shopping", OT: "Official task", OM: "Official meeting", HC: "Health care", FN: "Fitness", HM: "Home", FI: "Finance", MT: "Maintenance", EN: "Entertainment" };
const TASK_CATEGORIES = [
  { code: "PT", label: "Personal", icon: User },
  { code: "PS", label: "Shopping", icon: ShoppingBag },
  { code: "OT", label: "Work", icon: Briefcase },
  { code: "OM", label: "Meeting", icon: Users },
  { code: "HC", label: "Health", icon: HeartPulse },
  { code: "FN", label: "Fitness", icon: Dumbbell },
  { code: "HM", label: "Home", icon: HomeIcon },
  { code: "FI", label: "Finance", icon: Wallet },
  { code: "MT", label: "Maintenance", icon: Wrench },
  { code: "EN", label: "Fun", icon: Film },
];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MEALS = [["Breakfast", 0], ["Lunch", 300], ["Dinner", 660], ["Bedtime", 900]];
const all7 = [1, 1, 1, 1, 1, 1, 1];

const LS_KEY = "zs_data_v1";
const LAST_ACTIVE_KEY = "zs_last_active";
const MISSED_PENDING_KEY = "zs_missed_pending";
let pageMissedReminders = null;
const choreRe = /\b(clean|water|plant|laundry|trash|garbage|vacuum|mop|dish|sweep|dust|garden|bed)\b/i;
const CREDIT_LIMIT = 150000;
const REM_DEF = { Personal: 30, Official: 30, Health: 30, Finance: 2880, Maintenance: 4320 };
const REM_OPTS = [[15, "15 min before"], [30, "30 min before"], [60, "1 hour before"], [1440, "1 day before"], [2880, "2 days before"], [4320, "3 days before"], [10080, "1 week before"], [20160, "2 weeks before"]];
const CURS = ["LKR", "INR", "USD", "EUR", "GBP", "AUD", "CAD", "SGD", "AED", "JPY"];
const detectCur = () => { try { const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "", rg = ((navigator.language || "").split("-")[1] || "").toUpperCase(); if (/Colombo/.test(tz) || rg === "LK") return "LKR"; if (/Kolkata|Calcutta/.test(tz) || rg === "IN") return "INR"; return { GB: "GBP", AU: "AUD", CA: "CAD", SG: "SGD", AE: "AED", JP: "JPY", DE: "EUR", FR: "EUR", IT: "EUR", ES: "EUR", NL: "EUR" }[rg] || "USD"; } catch (e) { return "USD"; } };
const MON3 = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const CLI_TPL = { PT: ["Dinner", "withfriends", "21:00", 120, "High"], PS: ["Shopping", "groceries", "18:00", 60, "Medium"], OT: ["ProjectTask", "officeWork", "09:00", 180, "High"], OM: ["TeamMeeting", "discussion", "10:30", 45, "High"], HC: ["DoctorCheckup", "hospital", "15:00", 30, "Medium"], FN: ["GymWorkout", "cardio", "07:00", 60, "Low"], HM: ["HomeCleaning", "livingroom", "16:00", 90, "Low"], FI: ["BillPayment", "onlineBank", "12:00", 15, "High"], MT: ["CarMaintenance", "garage", "11:00", 120, "Medium"], EN: ["MovieNight", "withfamily", "19:30", 120, "Low"] };
const cliTemplate = (k) => { const t = CLI_TPL[k] || CLI_TPL.PT, d = new Date(); d.setDate(d.getDate() + 1); return "=" + k + t[0] + "," + t[1] + "," + String(d.getDate()).padStart(2, "0") + MON3[d.getMonth()] + String(d.getFullYear()).slice(2) + "," + t[2] + "," + t[3] + "," + t[4]; };

const loadTess = loadTesseract;
const scale = (file, w) => new Promise((res, rej) => { const r = new FileReader(); r.onerror = rej; r.onload = () => { const im = new Image(); im.onerror = () => rej(new Error("Could not open this image.")); im.onload = () => { const k = Math.min(1, w / im.width); const c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", 0.85)); }; im.src = r.result; }; r.readAsDataURL(file); });
function analyze(text, mode) {
const lines = text.split("\n").map((l) => l.trim()).filter((l) => l.length > 1);
if (!lines.length) return { code: mode === "rx" ? "HC" : mode === "receipt" ? "FI" : "OT", title: mode === "rx" ? "Doctor consultation note" : mode === "receipt" ? "Scanned receipt" : "Scanned document", summary: "No readable text found in the image" };
const low = text.toLowerCase();
const rxR = /\b(rx|prescri\w*|tablets?|capsules?|mg|mcg|dose|daily|twice|doctor|dr\.?|patient|diagnos\w*|follow.?up|refill)\b/g;
const rcR = /\b(receipt|invoice|total|subtotal|amount|cash|change|tax|vat|qty|bill|paid)\b/g;
const a = (low.match(rxR) || []).length, b = (low.match(rcR) || []).length;
const type = mode !== "auto" ? mode : a > b ? "rx" : b > 0 ? "receipt" : "doc";
const date = (text.match(/\b(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})\b/) || [])[1];
if (type === "receipt") {
const tl = lines.filter((l) => /total|amount|due|paid/i.test(l) && !/sub/i.test(l));
let amt = (tl.map((l) => l.match(/\d[\d,]*\.\d{2}/g)).filter(Boolean).pop() || []).pop();
if (!amt) amt = (text.match(/\d[\d,]*\.\d{2}/g) || []).sort((x, y) => parseFloat(y.replace(/,/g, "")) - parseFloat(x.replace(/,/g, "")))[0];
return { code: "FI", title: "Scanned receipt" + (amt ? " \u00b7 " + amt : ""), summary: [lines[0], amt && "Total " + amt, date].filter(Boolean).join(" \u00b7 ") };
}
if (type === "rx") {
const meds = lines.filter((l) => /\d+\s*(mg|mcg|ml|g)\b|\b(tab|cap)/i.test(l)).slice(0, 4);
const fu = lines.find((l) => /follow.?up|review|next visit/i.test(l));
return { code: "HC", title: "Doctor consultation note", summary: [...meds, fu, date].filter(Boolean).join(" \u00b7 ") || lines.slice(0, 3).join(" \u00b7 ") };
}
return { code: "OT", title: "Scanned document", summary: lines.slice(0, 3).join(" \u00b7 ") };
}
const detectPlatform = () => {
// Native shells first: Capacitor / Cordova use the real OS status bar, so no mock is drawn.
const cap = window.Capacitor;
if (cap && cap.getPlatform) { const p = cap.getPlatform(); if (p === "ios" || p === "android") return p; }
const cp = window.cordova && window.device && String(window.device.platform || "").toLowerCase();
if (cp === "ios" || cp === "android") return cp;
const ua = navigator.userAgent || "";
if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "ios";
if (/Android/i.test(ua)) return "android";
return null;
};
const REAL = detectPlatform();
const FONTS = '"Inter Variable", Inter, "Noto Sans Sinhala", system-ui, sans-serif';
const PCSS = `
.zs input,.zs select,.zs textarea,.zs button{font-family:inherit}
.ios .zs-card{border-radius:20px}
.ios .rounded-xl{border-radius:14px}
.ios button{transition:opacity .15s}
.ios button:active{opacity:.55}
.android .zs-card{border-radius:12px;box-shadow:0 1px 2px rgba(0,0,0,.6),0 2px 6px 2px rgba(0,0,0,.3)}
.android .zs-chip{border-radius:8px}
.android .rounded-xl{border-radius:10px}
html.compact-mode{font-size:87%}
html.compact-mode svg{zoom:.88}
html.compact-mode .p-4{padding:.75rem}html.compact-mode .p-3{padding:.5rem}html.compact-mode .px-4{padding-left:.75rem;padding-right:.75rem}html.compact-mode .px-3{padding-left:.5rem;padding-right:.5rem}
html.compact-mode .py-3{padding-top:.5rem;padding-bottom:.5rem}html.compact-mode .py-2\\.5{padding-top:.375rem;padding-bottom:.375rem}html.compact-mode .py-2{padding-top:.25rem;padding-bottom:.25rem}
html.compact-mode .space-y-4>:not([hidden])~:not([hidden]){margin-top:.625rem!important}html.compact-mode .space-y-3>:not([hidden])~:not([hidden]){margin-top:.5rem!important}html.compact-mode .space-y-2>:not([hidden])~:not([hidden]){margin-top:.375rem!important}
html.compact-mode .gap-3{gap:.5rem}html.compact-mode .gap-2{gap:.375rem}html.compact-mode .mt-2{margin-top:.375rem}html.compact-mode .pb-2{padding-bottom:.375rem}
@keyframes zsShake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}
@keyframes zsShrink{from{width:100%}to{width:0}}
@keyframes zsRing{0%,100%{transform:rotate(0)}20%{transform:rotate(-18deg)}40%{transform:rotate(18deg)}60%{transform:rotate(-10deg)}}
.zs-ring{display:inline-flex;animation:zsRing 1s infinite}
.android button{position:relative;overflow:hidden}
.android button::after{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle,rgba(255,255,255,.3) 10%,transparent 10.01%) no-repeat 50%;transform:scale(10);opacity:0;transition:transform .5s,opacity 1s}
.android button:active::after{transform:scale(0);opacity:1;transition:0s}
.zs .zs-fab .zs-icon-button__surface{border-radius:50%;background:var(--blue);color:var(--on-blue);box-shadow:var(--shadow-md)}
.zs .zs-fab:hover .zs-icon-button__surface{background:var(--blue)}
.zs .zs-fab svg{width:24px;min-width:24px;height:24px;min-height:24px}
`;
const StatusBar = ({ plat, time }) => {
const ios = plat === "ios";
return (
<div className="relative flex items-center justify-between" style={{ height: "var(--sb)", padding: ios ? "8px 28px 0 32px" : "0 18px", color: C.t1 }}>
<span className="font-semibold tabular-nums leading-none" style={{ fontSize: ios ? 15 : 13 }}>{time}</span>
<span className="absolute left-1/2 rounded-full" style={{ transform: "translateX(-50%)", top: ios ? 11 : 9, width: ios ? 112 : 12, height: ios ? 32 : 12, background: "#000" }} />
<div className="flex items-center shrink-0" style={{ gap: 6 }}>
<svg width="17" height="11" viewBox="0 0 17 11" fill="currentColor" aria-label="Signal"><rect x="0" y="7" width="3" height="4" rx=".8" /><rect x="4.7" y="5" width="3" height="6" rx=".8" /><rect x="9.4" y="2.5" width="3" height="8.5" rx=".8" /><rect x="14" y="0" width="3" height="11" rx=".8" /></svg>
<span className="font-semibold leading-none" style={{ fontSize: ios ? 12 : 11 }}>5G</span>
<svg width="26" height="12" viewBox="0 0 26 12" fill="none" aria-label="Battery"><rect x=".5" y=".5" width="22" height="11" rx="3.2" stroke="currentColor" opacity=".45" /><rect x="2" y="2" width="19" height="8" rx="2" fill="currentColor" /><path d="M24 4v4c.8-.3 1.5-1.1 1.5-2S24.8 4.3 24 4z" fill="currentColor" opacity=".5" /></svg>
</div>
</div>
);
};
const LIM = { title: 30, notes: 90 };
const isoToFmt = (iso, f) => { const [y, m, d] = iso.split("-"); return f === "DMY" ? d + "/" + m + "/" + y : y + "/" + m + "/" + d; };
const maskTime = (v) => { const d = String(v).replace(/\D/g, "").slice(0, 4); return d.length > 2 ? d.slice(0, 2) + ":" + d.slice(2) : d; };
const DEFAULT_WH = { start: 540, end: 1020 };
const getWH = (isOverridden, custom) => (isOverridden && custom ? custom : DEFAULT_WH);
const hm = (n) => Math.floor(n / 60) + "h" + (n % 60 ? " " + (n % 60) + "m" : "");
const SHORTCUTS = {
  m1: { title: "Team meeting", code: "OM", dur: 30 }, m2: { title: "Client meeting", code: "OM", dur: 60 }, m3: { title: "Project review", code: "OM", dur: 45 },
  gym: { title: "Gym workout", code: "FN", dur: 45, heavy: true }, run: { title: "Morning run", code: "FN", dur: 30, heavy: false }, yoga: { title: "Yoga", code: "FN", dur: 30, heavy: false },
  meds: { title: "Take medicines", code: "HC", dur: 15 }, vit: { title: "Take vitamins", code: "HC", dur: 15 }, doc: { title: "Doctor appointment", code: "HC", dur: 60 },
  bill: { title: "Pay bill", code: "FI" }, rent: { title: "Pay rent", code: "FI" }, groc: { title: "Buy groceries", code: "PS", dur: 60 },
  clean: { title: "Clean room", code: "HM", dur: 30 }, water: { title: "Water plants", code: "HM", dur: 15 }, lunch: { title: "Lunch", code: "PT", dur: 45 }, call: { title: "Phone call", code: "PT", dur: 15 },
};
const expandShortcut = (raw) => (/\s$/.test(raw) ? SHORTCUTS[raw.trim().toLowerCase()] || null : null);
const lsGet = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
const readLastActive = () => { try { const value = Number(localStorage.getItem(LAST_ACTIVE_KEY)); return value > 0 ? value : Date.now(); } catch (e) { return Date.now(); } };
const saveLastActive = (value) => { try { localStorage.setItem(LAST_ACTIVE_KEY, String(value)); } catch (e) {} };
const readPendingMissed = () => { try { const value = JSON.parse(localStorage.getItem(MISSED_PENDING_KEY) || "[]"); return Array.isArray(value) ? value.filter((event) => event && typeof event.key === "string" && Number.isFinite(event.when)) : []; } catch (e) { return []; } };
const PRI_BG = { High: "#EF444426", Medium: "#F59E0B26", Low: "#10B98126" };
const makeMigrationDefaults = (today, existing = false) => ({
  extras: [], backlog: [], done: {}, taken: {},
  medications: [], freq: {},
  shift: 0, consultState: {}, off: {}, compact: false, snz: {}, dis: {}, remDef: REM_DEF,
  baseCur: detectCur(), autoRead: false, restS: 22, restE: 6,
  ledger: [], budget: 0, creditOpen: 0, mCredit: false,
  habits: [{ id: "h1", name: "Drink water", log: [] }, { id: "h2", name: "Workout", log: [] }, { id: "h3", name: "Read", log: [] }],
  goals: [{ id: "g1", name: "Buy Laptop", target: 150000, saved: 0 }],
  surplus: 0, notifOn: false, notifLog: [],
  checks: [{ id: "c1", text: "Milk", list: "Groceries", done: false }, { id: "c2", text: "Eggs", list: "Groceries", done: false }, { id: "c3", text: "Take out the trash", list: "Tasks", done: false }],
  notifs: [], touched: [], skipped: {}, creditPaid: 0, smallText: false, emg: {}, vitals: [], savedAt: 0,
});
const SAVED_RAW = (() => { try { return JSON.parse(localStorage.getItem(LS_KEY)) || null; } catch (e) { return null; } })();
const SAVED = migrate(SAVED_RAW, makeMigrationDefaults(isoOf(new Date()), !!SAVED_RAW));

function App() {
const [clock, setClock] = useState(new Date());
const todayNow = isoOf(clock);
const draftInit = useRef(false);
const cliRef = useRef(null);
const cliRef2 = useRef(null);
const stripRef = useRef(null);
const [navO, setNavO] = useState(false);
useEffect(() => {
  if (!navO) return undefined;
  const closeOnEscape = (event) => {
    if (event.key === "Escape") setNavO(false);
  };
  document.addEventListener("keydown", closeOnEscape);
  return () => document.removeEventListener("keydown", closeOnEscape);
}, [navO]);
const [fabHidden, setFabHidden] = useState(false);
const [mTitleFocused, setMTitleFocused] = useState(false);
const [shortcutsHelpOpen, setShortcutsHelpOpen] = useState(false);
const [gatePin, setGatePin] = useState("");
const [repF, setRepF] = useState({ p: "month", c: "All" });
const [workHrs, setWorkHrs] = useState(() => { try { const v = JSON.parse(lsGet("zs_wh", "null")); return v && v.start >= 0 && v.end >= 0 ? v : { ...DEFAULT_WH }; } catch (e) { return { ...DEFAULT_WH }; } });
const [isOverridden, setIsOverridden] = useState(() => lsGet("zs_whover", "0") === "1");
const [tab, setTab] = useState("agenda");
const [plat, setPlat] = useState(REAL || "ios");
const [toast, setToast] = useState("");
const [scan, setScan] = useState(null);
const [remDef, setRemDef] = useState(SAVED.remDef || REM_DEF), [baseCur, setBaseCur] = useState(SAVED.baseCur || detectCur()), [autoRead, setAutoRead] = useState(!!SAVED.autoRead);
const [snack, setSnack] = useState(null), [snackSec, setSnackSec] = useState(5);
const [checks, setChecks] = useState(() => SAVED.checks || [{ id: "c1", text: "Milk", list: "Groceries", done: false }, { id: "c2", text: "Eggs", list: "Groceries", done: false }, { id: "c3", text: "Take out the trash", list: "Tasks", done: false }]);
const [histO, setHistO] = useState(false), [histF, setHistF] = useState("y"), [chkO, setChkO] = useState(false), [chkList, setChkList] = useState("Tasks"), [chkIn, setChkIn] = useState("");
useEffect(() => { if (!snack) return; setSnackSec(5); const i = setInterval(() => setSnackSec((x) => Math.max(0, x - 1)), 1000), t = setTimeout(() => setSnack(null), 5000); return () => { clearInterval(i); clearTimeout(t); }; }, [snack]);
const [smallText, setSmallText] = useState(!!SAVED.smallText);
const [unl, setUnl] = useState(""), [pinIn, setPinIn] = useState("");
const { needRefresh, update, dismiss } = useAppUpdate();
useEffect(() => { document.documentElement.classList.toggle("compact-mode", smallText); }, [smallText]);
useEffect(() => { const q = new URLSearchParams(location.search); if (q.get("add")) setManual(true); }, []);
const [repO, setRepO] = useState(false), [hgO, setHgO] = useState(false), [rcView, setRcView] = useState(""), [mRc, setMRc] = useState("");
const [micHelp, setMicHelp] = useState(false), [restS, setRestS] = useState(SAVED.restS ?? 22), [restE, setRestE] = useState(SAVED.restE ?? 6);
const [selDate, setSelDate] = useState(todayNow);
const [cal, setCal] = useState(null), [calDay, setCalDay] = useState(todayNow);
const [theme, setTheme] = useState(() => { try { return localStorage.getItem("zs_theme") || "dark"; } catch (e) { return "dark"; } });
const [undo, setUndo] = useState(null), [snz, setSnz] = useState(SAVED.snz || {}), [dis, setDis] = useState(SAVED.dis || {}), [exp, setExp] = useState(false);
useEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem("zs_theme", theme); } catch (e) {} const m = document.querySelector("meta[name=theme-color]"); if (m) m.content = theme === "dark" ? "#0D0F12" : theme === "oled" ? "#000000" : "#F4F6F9"; }, [theme]);
const [dv, setDv] = useState(() => { try { return JSON.parse(localStorage.getItem("zs_drive")) || {}; } catch (e) { return {}; } });
const [dOpen, setDOpen] = useState(false), [dBusy, setDBusy] = useState(false), [dErr, setDErr] = useState(""), [listen, setListen] = useState(false);
const {
  cmdIn, cmdLog, logSeen, missedApplied, missedList, missedOpen, nfDate, nfTime, nfTitle, nfTried,
  notifLog, notifO, notifOn, notifSeen, notifs, perm, setCmdIn, setCmdLog, setMissedList,
  setMissedOpen, setNfDate, setNfTime, setNfTitle, setNfTried, setNotifLog, setNotifO,
  setNotifOn, setNotifs, setPerm, setTestRes, setTriggerStatus, testRes, triggerStatus,
} = useNotifications(SAVED);
const finance = useFinance(SAVED);
const {
  budEdit, budget, creditOpen, creditPaid, cpAmt, gAdd, gForm, goals, hName, habits, ledger,
  mCredit, setBudEdit, setBudget, setCreditOpen, setCreditPaid, setCpAmt, setGAdd, setGForm,
  setGoals, setHName, setHabits, setLedger, setMCredit, setSurplus, setTxf, surplus, txf,
} = finance;
const {
  aCat, agendaCats, agendaDates, allItems, area, areaList, areaTiles, backlog, badge, compact, deleteChoice,
  done, drawer, durCustom, ed, extras, mAlreadyDid, mAmt, mCode, mCur, mDate, mDateS, mDur, mEndS, mHeavy,
  mHH, mKeys, mMM, mMode, mNotes, mNum, mPri, mRate, mRem, mRemC, mRep, mRepM, mSched, mTitle, mTried,
  manual, mPay, off, openB, preview, priSheet, q, secs, selArea, selCat, shown, skipped, sortBy, sortPri,
  tasks, todayTasks, touched, vBacklog, vp,
  setACat, setArea, setBacklog, setBadge, setCompact, setDeleteChoice, setDone, setDrawer, setDurCustom,
  setEd, setExtras, setMAlreadyDid, setMAmt, setMCode, setMCur, setMDate, setMDateS, setMDur, setMEndS,
  setMHeavy, setMHH, setMKeys, setMMM, setMMode, setMNotes, setMNum, setMPay, setMPri, setMRate, setMRem,
  setMRemC, setMRep, setMRepM, setMSched, setMTitle, setMTried, setManual, setOff, setOpenB, setPriSheet,
  setQ, setSecs, setSkipped, setSortBy, setSortPri, setTouched, setVp, cli, setCli,
} = useTasks({ saved: SAVED, selectedDate: selDate, categories: CATS, formatTime: fmt, parseCommand: parse, defaultCurrency: SAVED.baseCur || detectCur() });
const tok = useRef(null), snap = useRef({}), savedAt = useRef(0), first = useRef(true), recRef = useRef(null);
const patchDv = (p) => setDv((v) => { const n = { ...v, ...p }; try { localStorage.setItem("zs_drive", JSON.stringify(n)); } catch (e) {} return n; });
const flash = (m) => { setToast(m); setTimeout(() => setToast(""), m.endsWith(" · Google Drive") ? 2500 : 2600); };
const startSnack = (text, fn) => setSnack({ text, fn, k: Date.now() });
const {
  adherence: adh, anchors, cForm, consult, consultState, deleteMedication, doses, emg, emgO,
  emptyMedForm, freq, mealCards, medEdit, medForm, medications, medSheet, openMedForm,
  saveMedication, setCForm, setConsult, setConsultState, setEmg, setEmgO, setFreq, setMedEdit,
  setMedForm, setMedications, setMedSheet, setShift, setTaken, setVf, setVitO, setVitals, shift, taken,
  todayDoses, vf, vitals, vitO,
} = useHealth({ saved: SAVED, selectedDate: selDate, today: todayNow, meals: MEALS, days: all7, flash, startSnack });
useEffect(() => {
if (first.current) { first.current = false; savedAt.current = SAVED.savedAt || 0; }
else savedAt.current = Date.now();
const payload = { version:4, extras, backlog, done, skipped, taken, medications, freq, shift, consultState, off, compact, snz, dis, remDef, baseCur, autoRead, restS, restE, ledger, budget, creditOpen, mCredit, habits, goals, surplus, notifOn, notifLog, checks, notifs, touched, creditPaid, smallText, emg, vitals, savedAt: savedAt.current };
snap.current = payload;
const timer = setTimeout(() => {
try { localStorage.setItem(LS_KEY, JSON.stringify(payload)); }
catch (e) { flash("Storage is full. Export a backup or remove receipt/scan images"); }
}, 500);
return () => clearTimeout(timer);
}, [extras, backlog, done, skipped, taken, medications, freq, shift, consultState, off, compact, snz, dis, remDef, baseCur, autoRead, restS, restE, ledger, budget, creditOpen, mCredit, habits, goals, surplus, notifOn, notifLog, checks, notifs, touched, creditPaid, smallText, emg, vitals]);
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const loadGsi = (cb, er) => loadGoogleIdentity().then(cb).catch(er);
useEffect(() => { if (dOpen) loadGsi(); }, [dOpen]);
const getToken = () => new Promise((res, rej) => {
console.log("Google Client ID defined:", Boolean(GOOGLE_CLIENT_ID));
if (!GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID.startsWith("YOUR_GOOGLE_CLIENT_ID")) return rej(new Error("Google Client ID is missing. Check VITE_GOOGLE_CLIENT_ID in .env and restart the dev server."));
if (tok.current && tok.current.exp > Date.now() + 60000) return res(tok.current.t);
loadGsi(() => { try { window.google.accounts.oauth2.initTokenClient({ client_id: GOOGLE_CLIENT_ID, scope: "https://www.googleapis.com/auth/drive.appdata", callback: (r) => { if (r.error) return rej(new Error(r.error_description || r.error)); tok.current = { t: r.access_token, exp: Date.now() + (r.expires_in || 3600) * 1000 }; res(r.access_token); }, error_callback: (e) => rej(new Error(e.type === "popup_closed" ? "Sign-in was cancelled." : "Sign-in failed. Allow pop-ups for Google sign-in."))}).requestAccessToken(); } catch (e) { rej(e); } }, rej);
});
const applyData = (raw) => {
const d = migrate(raw, makeMigrationDefaults(todayNow));
setExtras(d.extras); setBacklog(d.backlog); setDone(d.done); setTaken(d.taken);
setMedications(migrateMedications(d.medications, []));
setFreq(d.freq); setShift(d.shift); setConsultState(d.consultState); setOff(d.off); setCompact(d.compact);
setSnz(d.snz); setDis(d.dis); setRemDef(d.remDef); setBaseCur(d.baseCur); setAutoRead(d.autoRead);
setRestS(d.restS); setRestE(d.restE); setLedger(d.ledger); setBudget(d.budget); setCreditOpen(d.creditOpen); setMCredit(d.mCredit); setSkipped(d.skipped || {});
setHabits(d.habits); setGoals(d.goals); setSurplus(d.surplus); setNotifOn(d.notifOn); setNotifLog(d.notifLog); setChecks(d.checks);
setNotifs(d.notifs); setTouched(d.touched); setCreditPaid(d.creditPaid); setSmallText(d.smallText); setEmg(d.emg); setVitals(d.vitals);
};
const sync = async () => { setDBusy(true); setDErr(""); try {
const H = { Authorization: "Bearer " + (await getToken()) }, API = "https://www.googleapis.com/", ok = (r) => { if (!r.ok) throw new Error("Google Drive error " + r.status + (r.status === 403 ? " (is the Drive API enabled?)" : "")); return r; };
const q = await (await ok(await fetch(API + "drive/v3/files?spaces=appDataFolder&fields=files(id)&q=" + encodeURIComponent("name='zs_data_v1.json'"), { headers: H }))).json();
const f = q.files && q.files[0], local = snap.current; let res = "Backed up";
if (f) { const r = await (await ok(await fetch(API + "drive/v3/files/" + f.id + "?alt=media", { headers: H }))).json(); if (r && r.extras && (r.savedAt || 0) > (local.savedAt || 0)) { applyData(r); res = "Restored newer backup"; } else await ok(await fetch(API + "upload/drive/v3/files/" + f.id + "?uploadType=media", { method: "PATCH", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify(local) })); }
else { const b = "zsb", mp = "--" + b + "\r\nContent-Type: application/json\r\n\r\n" + JSON.stringify({ name: "zs_data_v1.json", parents: ["appDataFolder"] }) + "\r\n--" + b + "\r\nContent-Type: application/json\r\n\r\n" + JSON.stringify(local) + "\r\n--" + b + "--"; await ok(await fetch(API + "upload/drive/v3/files?uploadType=multipart", { method: "POST", headers: { ...H, "Content-Type": "multipart/related; boundary=" + b }, body: mp })); }
patchDv({ linked: true, last: Date.now() }); flash(res + " \u00b7 Google Drive");
} catch (e) { setDErr(e.message || "Sync failed"); } finally { setDBusy(false); } };
const driveOff = () => { try { window.google.accounts.oauth2.revoke(tok.current.t); } catch (e) {} tok.current = null; patchDv({ linked: false, last: null }); setDErr(""); };
const connected = !!(tok.current && tok.current.exp > clock.getTime());
const mins = dv.last ? Math.floor((clock.getTime() - dv.last) / 60000) : 0;
const dStatus = connected ? "Connected to Google Drive \u2022 Synced " + (dv.last ? (mins < 1 ? "just now" : mins + " min ago") : "not yet") : dv.linked ? "Linked to Google Drive \u2022 Sign in again to sync" : "Not connected to Google Drive";
useEffect(() => { if (!connected || dv.auto === false) return; const i = setTimeout(sync, 8000); return () => clearTimeout(i); }, [extras, backlog, done, skipped, taken, medications, freq, shift, consultState, off, compact, snz, dis, remDef, baseCur, autoRead, restS, restE, ledger, budget, creditOpen, mCredit, habits, goals, surplus, notifOn, notifLog, checks, notifs, touched, creditPaid, smallText, emg, vitals]);
const startVoice = () => { const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) { flash("Voice input isn't supported in this browser. Try Chrome or Safari."); return; } if (listen) { recRef.current && recRef.current.stop(); return; } const r = new SR(); r.lang = navigator.language || "en-US"; r.interimResults = true; r.continuous = false; r.onstart = () => setListen(true); r.onresult = (e) => { const t = Array.from(e.results).map((x) => x[0].transcript).join(" ").trim(); setMTitle((t.charAt(0).toUpperCase() + t.slice(1)).slice(0, LIM.title)); if (e.results[e.results.length - 1].isFinal) { const pv = parseVoice(t, { baseCur, today: todayNow, weekday: clock.getDay() }); setMTitle(pv.title.slice(0, LIM.title)); setMNotes(pv.notes.slice(0, LIM.notes)); setMCode(pv.code); if (pv.amt != null) { setMAmt(String(pv.amt)); setMCur(pv.cur); if (pv.cur === baseCur) setMRate(""); } if (pv.date) setMDate(pv.date); if (pv.time != null) { setMSched(true); setMHH(p2(Math.floor(pv.time / 60))); setMMM(p2(pv.time % 60)); } setVp({ heard: t, ...pv }); } }; r.onerror = (e) => { setListen(false); if (e.error === "not-allowed" || e.error === "service-not-allowed") setMicHelp(true); else flash(e.error === "no-speech" ? "I didn't hear anything. Tap Voice Add and try again." : "Didn't catch that. Please try again."); }; r.onend = () => setListen(false); recRef.current = r; try { r.start(); } catch (e) { setListen(false); } };
useEffect(() => { if (!undo) return; const i = setTimeout(() => setUndo(null), 5000); return () => clearTimeout(i); }, [undo]);
useEffect(() => { const i = setInterval(() => setClock(new Date()), 5000); return () => clearInterval(i); }, []);
const secCats = CATS.map((c) => [c, allItems.filter((t) => t.cat === c).length + (c === "Health" ? medications.length : 0)]).filter((x) => x[1]);

const {
  bioAvail, bioOn, bioRun, chooseMode, failPad, lockRemain, locked, loginDone, padBusy, padErr,
  padPress, padShake, padVal, pin, removePin, repLock, reportsUnlocked, resetPad, sec, secLen,
  setLock, setLocked, setPadVal, setRepLock, setReportsUnlocked, setSetLock, setSettingsUnlocked,
  setSetup, setup, setupDone, settingsUnlocked, verifyPin,
} = useSecurity({ savedPin: SAVED.pin, tab, flash });
const toMin = (s) => { const m = s && s.match(/^(\d{1,2}):(\d{2})$/); if (!m) return null; const h = +m[1], n = +m[2]; return h < 24 && n < 60 ? h * 60 + n : null; };
const create = ({ code, title, notes = "", date, time, pri, extra = {}, completed = false }) => {
const cat = CODES[code];
const p = pri ? pri[0].toUpperCase() + pri.slice(1).toLowerCase() : "Medium";
if (time != null) {
const id = nextId(code, allItems);
setExtras((e) => [...e, { id, cat, title, notes, t: time, flex: false, date: date || selDate, pri: p, ...extra }]);
if (completed) setDone((d) => ({ ...d, [id]: date || selDate }));
flash(completed ? id + " logged as completed" : id + " scheduled" + ((date || selDate) !== todayNow ? " on " + (date || selDate) : " today") + " at " + fmt(time));
} else {
const id = nextId("BK", allItems);
setBacklog((b) => [...b, { id, cat, title, notes: notes || (date ? "Due " + date : ""), pri: p, ...extra }]);
flash(id + " saved to backlog");
}
};
const categoryCode = (category) => ({ Personal:"PT", Official:"OT", Health:"HC", Fitness:"FN", Home:"HM", Finance:"FI", Maintenance:"MT", Entertainment:"EN" }[category] || "OT");
const addBacklog = (cat, title, notes = "") => create({ code: categoryCode(cat), title, notes });
const schedule = (item) => {
const used = new Set(tasks.filter((t) => t.date === selDate).map((t) => t.t));
let t = 720;
while (used.has(t)) t += 30;
setExtras((e) => [...e, { ...item, t, flex: true, date: selDate, pri: item.pri || "Medium" }]);
setBacklog((b) => b.filter((x) => x.id !== item.id));
};
const isLocked = (id) => !!done[id] && done[id] !== todayNow;
const toggleDone = (t) => {
setTouched((x) => (x.includes(t.id) ? x : [...x, t.id]));
if (done[t.id]) {
  if (isLocked(t.id) && !confirm("Unlock this past completed item and correct it?")) return;
  setDone((d) => { const n = { ...d }; delete n[t.id]; return n; });
  setSkipped((s) => { const n = { ...s }; delete n[t.id]; return n; });
  setUndo(null);
  return;
}
setSkipped((s) => { const n = { ...s }; delete n[t.id]; return n; });
setDone((d) => ({ ...d, [t.id]: todayNow }));
setUndo({ id: t.id, title: t.title, k: Date.now() });
};
const undoDone = () => { setDone((d) => { const n = { ...d }; delete n[undo.id]; return n; }); setUndo(null); };
const completeTask = (task) => {
  if (isLocked(task.id) && !confirm("Unlock this past completed item and mark it completed again?")) return;
  setSkipped((s) => { const n = { ...s }; delete n[task.id]; return n; });
  setDone((d) => ({ ...d, [task.id]: todayNow }));
  setUndo({ id: task.id, title: task.title, k: Date.now() });
};
const skipTask = (task) => {
  if (isLocked(task.id) && !confirm("Unlock this past completed item and mark it skipped?")) return;
  setDone((d) => { const n = { ...d }; delete n[task.id]; return n; });
  setSkipped((s) => ({ ...s, [task.id]: todayNow }));
  startSnack("Skipped " + task.title, () => setSkipped((s) => { const n = { ...s }; delete n[task.id]; return n; }));
};
const carryTaskToToday = (task) => {
  if (isLocked(task.id) && !confirm("Unlock this past completed item and carry it to today?")) return;
  setExtras((items) => items.map((item) => item.id === task.id ? { ...item, date: todayNow } : item));
  setDone((d) => { const n = { ...d }; delete n[task.id]; return n; });
  setSkipped((s) => { const n = { ...s }; delete n[task.id]; return n; });
  setTouched((x) => x.filter((id) => id !== task.id));
  flash("Carried over to " + isoToFmt(todayNow, "DMY"));
};
const nowMin = clock.getHours() * 60 + clock.getMinutes();
const grpOf = (c) => (c === "Fitness" ? "Health" : REM_DEF[c] != null ? c : c === "Official" ? "Official" : "Personal");
const remOf = (t) => (t.rem != null ? t.rem : remDef[grpOf(t.cat)] || 30);
const remLabel = (m) => (m % 10080 === 0 ? m / 10080 + " week" + (m > 10080 ? "s" : "") : m % 1440 === 0 ? m / 1440 + " day" + (m > 1440 ? "s" : "") : m % 60 === 0 ? m / 60 + " hour" + (m > 60 ? "s" : "") : m + " min");
const inRest = (m) => (restS > restE ? m >= restS * 60 || m < restE * 60 : m >= restS * 60 && m < restE * 60);
const homeClashes = (date, time, selfId) => { const o = tasks.filter((t) => t.cat === "Home" && t.id !== selfId && t.date === date && t.t != null && Math.abs(t.t - time) < 30), r = o.map((t) => "Overlaps with \u201c" + t.title + "\u201d at " + fmt(t.t)); if (inRest(time)) r.push("Falls within your rest period (" + p2(restS) + ":00\u2013" + p2(restE) + ":00)"); return r; };
const mTime = +mHH * 60 + +mMM, mHomeWarn = mCode === "HM" && mSched ? homeClashes(mDate, mTime, null) : [];
const isPastSchedule = (date, time) => date < todayNow || (date === todayNow && time <= nowMin);
const mPastWarning = mSched && !mAlreadyDid && isPastSchedule(mDate, mTime);
const choreSug = /water|dish|bed|trash|garbage/i.test(mTitle) ? "daily" : "weekly";
const hhmmToMin = (str) => { const [h, mi] = String(str).split(":"); return +h * 60 + +mi; };
const defDur = 30, durEff = mEndS ? hhmmToMin(mEndS) - mTime : +mDur || defDur, endEff = mTime + durEff;
const dfmt = "DMY", tstep = 15; // single global date format (DD/MM/YYYY) and fixed 15-minute step
useEffect(() => { setMDateS(isoToFmt(mDate, dfmt)); }, [mDate, dfmt]);
useEffect(() => { const m = +mMM; if (m % tstep) { const up = Math.ceil(m / tstep) * tstep; if (up >= 60) { setMMM("00"); setMHH(p2((+mHH + 1) % 24)); } else setMMM(p2(up)); } }, [tstep, dfmt]);
useEffect(() => { if (!draftInit.current) { draftInit.current = true; try { const d = JSON.parse(localStorage.getItem("zs_draft") || "null"); if (d && d.mDate) { setMDate(d.mDate); setMHH(d.mHH); setMMM(d.mMM); setMDur(d.mDur || ""); setMEndS(d.mEndS || ""); } } catch (e) {} return; } const t = setTimeout(() => { try { localStorage.setItem("zs_draft", JSON.stringify({ mDate, mHH, mMM, mDur, mEndS })); setBadge(true); setTimeout(() => setBadge(false), 2000); } catch (e) {} }, 400); return () => clearTimeout(t); }, [mDate, mHH, mMM, mDur, mEndS, todayNow]);
const minOpts = (cur) => [...new Set([...Array.from({ length: 60 / tstep }, (_, i) => p2(i * tstep)), cur])].sort();
const dfErr = parseDateS(mDateS, "DMY") ? "" : mDateS.length < 10 ? "Enter the date as DD/MM/YYYY" : "That date doesn't exist. Use DD/MM/YYYY";
const validateNotif = (title, dateIso, minutes) => { if (!String(title).trim()) return "Title is required"; if (String(title).trim().length > 40) return "Title is too long (max 40 characters)"; if (!dateIso) return "Date must be in DD/MM/YYYY format"; if (minutes == null) return "Time must be in 24-hour HH:mm format (e.g. 14:30)"; if (new Date(dateIso + "T00:00:00").getTime() + minutes * 60000 <= Date.now()) return "That date and time is in the past"; return ""; };
const saveNotif = (title, dateIso, minutes) => { const err = validateNotif(title, dateIso, minutes); if (err) return err; setNotifs((n) => [...n, { id: "N" + Date.now().toString(36), title: String(title).trim(), date: dateIso, t: minutes }]); return ""; };
const sysNotify = (title, body) => { const o = { body, icon: "icon-192.png", tag: "zs-" + Date.now() }; const reg = navigator.serviceWorker && navigator.serviceWorker.getRegistration ? navigator.serviceWorker.getRegistration() : Promise.resolve(null); return reg.then((r) => showReminderNotification(r, title, o, window.Notification)); };
const testNotif = async () => { let msg, ok = false; if (!("Notification" in window)) msg = "This browser doesn't support notifications."; else { let p = Notification.permission; if (p === "default") { p = await Notification.requestPermission(); setPerm(p); } if (p !== "granted") msg = "Notifications are blocked. Allow them in your browser's site settings, then test again."; else { try { await sysNotify("ZenSchedule test", "If you can see this, notifications are working \u2713"); ok = true; msg = "Test notification sent at " + fmt(nowMin) + ". If nothing appeared, check Do Not Disturb and your device's notification settings."; } catch (e) { msg = "Couldn't show the notification: " + (e && e.message ? e.message : "unknown error"); } } } setTestRes({ ok, msg }); flash(ok ? "Test notification sent" : "Test failed"); return { ok, msg }; };
const parseCmd = (line) => { const [c, ...r] = line.trim().split(/\s+/); return { cmd: (c || "").toLowerCase(), body: r.join(" ") }; };
const sortedN = [...notifs].sort((a, b) => (a.date + p2(Math.floor(a.t / 60)) + p2(a.t % 60)).localeCompare(b.date + p2(Math.floor(b.t / 60)) + p2(b.t % 60)));
const runCmd = async (line) => { if (!line.trim()) return; const { cmd, body } = parseCmd(line); let out = "", ok = true; if (cmd === "help") out = 'notify "Title" DD/MM/YYYY HH:mm   schedule a notification\nnotify "Title" tomorrow 09:00      relative date\nlist                              show scheduled\ndelete <number|id>                remove one\ntest                              send a test alert\nstatus                            permission status\nclear                             clear this screen'; else if (["notify", "add", "set", "schedule"].includes(cmd)) { const a = parseNotifArgs(body, todayNow), err = saveNotif(a.title, a.date, a.minutes); if (err) { ok = false; out = "\u2717 " + err + '\n  usage: notify "Title" DD/MM/YYYY HH:mm'; } else out = '\u2713 Scheduled "' + a.title + '" for ' + isoToFmt(a.date, "DMY") + " " + fmt(a.minutes); } else if (cmd === "list") out = sortedN.length ? sortedN.map((n, i) => i + 1 + ". [" + n.id + "] " + n.title + " \u2014 " + isoToFmt(n.date, "DMY") + " " + fmt(n.t)).join("\n") : "No notifications scheduled."; else if (cmd === "delete" || cmd === "rm") { const k = body.trim(), it = sortedN[+k - 1] || sortedN.find((n) => n.id.toLowerCase() === k.toLowerCase()); if (!it) { ok = false; out = "\u2717 No notification matches \"" + k + "\". Use list to see numbers."; } else { setNotifs((n) => n.filter((x) => x.id !== it.id)); out = '\u2713 Deleted "' + it.title + '"'; } } else if (cmd === "status" || cmd === "perm") out = "Notification permission: " + perm; else if (cmd === "test") { const r = await testNotif(); ok = r.ok; out = (r.ok ? "\u2713 " : "\u2717 ") + r.msg; } else if (cmd === "clear") { setCmdLog([]); setCmdIn(""); return; } else { ok = false; out = "\u2717 Unknown command \"" + cmd + "\". Type help."; } setCmdLog((l) => [...l, { c: line.trim(), o: out, ok }].slice(-30)); setCmdIn(""); if (cmd !== "help" && cmd !== "list" && cmd !== "test") flash(out.split("\n")[0]); };
useEffect(() => { try { localStorage.setItem("zs_replock", repLock ? "1" : "0"); localStorage.setItem("zs_setlock", setLock ? "1" : "0"); } catch (e) {} }, [repLock, setLock]);
useEffect(() => { if (tab !== "settings") setSettingsUnlocked(false); if (tab !== "reports") setReportsUnlocked(false); setGatePin(""); }, [tab]);
const hasReportAccess = !pin || !repLock || reportsUnlocked, hasSettingsAccess = !pin || !setLock || settingsUnlocked;
useEffect(() => { try { localStorage.setItem("zs_wh", JSON.stringify(workHrs)); localStorage.setItem("zs_whover", isOverridden ? "1" : "0"); } catch (e) {} }, [workHrs, isOverridden]);
const effWH = getWH(isOverridden, workHrs), effSpan = whSpan(effWH);
const setWhPart = (k, part, val) => { const cur = workHrs[k], h = part === "h" ? +val : Math.floor(cur / 60), mi = part === "m" ? +val : cur % 60, nx = { ...workHrs, [k]: h * 60 + mi }; if (nx.start === nx.end) { flash("Start and end times can't be the same"); return; } setWorkHrs(nx); };
const applyTemplate = (t) => { setMTitle(t.title); setMCode(t.code); if (t.dur) { setMDur(String(t.dur)); setMEndS(""); } if (t.heavy !== undefined) setMHeavy(t.heavy); flash("Shortcut expanded: " + t.title + (t.dur ? " \u00b7 " + t.dur + " min" : "")); };
const recentTitles = [...new Set([...extras].reverse().map((t) => t.title))].slice(0, 40);
const pickRecent = (title) => { const it = [...extras].reverse().find((t) => t.title === title); setMTitle(title); if (!it) return; const k = Object.keys(CODES).find((c) => CODES[c] === it.cat); if (k) setMCode(k); if (it.dur) { setMDur(String(it.dur)); setMEndS(""); } if (it.pri) setMPri(it.pri); if (it.notes) setMNotes(String(it.notes).slice(0, LIM.notes)); };
const completeDate = () => { const d = mDateS.replace(/\D/g, ""), now = new Date(), Y = now.getFullYear(), M = p2(now.getMonth() + 1); let out = null; if (dfmt === "DMY") { if (d.length === 2) out = d + "/" + M + "/" + Y; else if (d.length === 4) out = d.slice(0, 2) + "/" + d.slice(2) + "/" + Y; } else if (d.length === 2) out = Y + "/" + M + "/" + d; else if (d.length === 4 && !d.startsWith("20")) out = Y + "/" + d.slice(0, 2) + "/" + d.slice(2); if (out) { setMDateS(out); const iso = parseDateS(out, dfmt); if (iso) setMDate(iso); } };
const fillCli = (k, ref) => { setCli(cliTemplate(k)); setTimeout(() => { const el = ref.current; if (el) { el.focus(); el.setSelectionRange(1 + k.length, 1 + k.length + (CLI_TPL[k] || CLI_TPL.PT)[0].length); } }, 0); };
const PRI_COL = { High: C.red, Medium: C.am, Low: C.em };
const openPri = (t) => { if (isLocked(t.id) && !confirm("Unlock this past completed item and change its priority?")) return; setDone((d) => isLocked(t.id) ? (() => { const n = { ...d }; delete n[t.id]; return n; })() : d); setPriSheet(t.id); };
const setPri = (id, p) => { const f = (x) => (x.id === id ? { ...x, pri: p } : x); setExtras((e) => e.map(f)); setBacklog((b) => b.map(f)); setPriSheet(null); flash("Priority set to " + p + (sortPri ? " \u00b7 list re-sorted" : "")); };
const priBadge = (t) => {
  const p = t.pri || "Medium";
  const tone = p === "High" ? "danger" : p === "Medium" ? "warn" : "success";
  return (
    <span
      role="button"
      tabIndex={0}
      aria-label={"Priority " + p + ". Tap to change"}
      onClick={(event) => { event.stopPropagation(); openPri(t); }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          event.stopPropagation();
          openPri(t);
        }
      }}
      className="inline-flex cursor-pointer align-middle"
    >
      <Badge tone={tone}>
        <span className="inline-flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: PRI_COL[p] }} />
          {p} {"\u25be"}
        </span>
      </Badge>
    </span>
  );
};
const hasEnd = mSched;
const hasDuration = mSched || mCode === "FN";
const selectedDuration = durCustom || mEndS || ![15, 30, 60].includes(durEff) ? "custom" : String(durEff);
const endSummary = `Start ${fmt(mTime)} \u2192 End ${fmt(endEff)} \u00b7 ${durEff > 0 ? durEff : 0} min (End = Start + Duration)`;
const endErr = hasEnd ? (durEff <= 0 ? "End time can't be earlier than the start time" : endEff >= 1440 ? "End time must be before 24:00. Shorten the duration or start earlier" : "") : "";
const durErr = mCode === "FN" && durEff > 0 ? (durEff < 5 ? "Workout duration must be at least 5 minutes" : durEff > 180 ? "Workout duration can't exceed 3 hours (180 min)" : "") : "";
const burnout = mCode === "FN" && mHeavy && (() => { const dN = (d) => Math.round(new Date(d + "T00:00:00") / 864e5), all = [...tasks.filter((t) => t.cat === "Fitness" && t.heavy && t.date).map((t) => dN(t.date)), dN(mDate)], x = dN(mDate); if (all.filter((d) => d === x).length > 3) return true; for (let st = x - 6; st <= x; st++) if (all.filter((d) => d >= st && d <= st + 6).length > 3) return true; return false; })();
const say12 = (m) => { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mi = m % 60, h12 = h % 12 || 12; return h12 + (mi ? ":" + String(mi).padStart(2, "0") : "") + " " + (h < 12 ? "AM" : "PM"); };
const spokenTimes = (str) => String(str || "").replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g, (_, h, mi) => say12(+h * 60 + +mi));
const readText = (a) => a.kind + ": " + spokenTimes(a.title) + ", at " + say12(a.at) + (a.notes ? ". " + spokenTimes(a.notes) : "") + (a.mins > 1 ? ". Starts in " + remLabel(Math.round(a.mins)) : ".");
const speak = (txt) => { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = navigator.language || "en-US"; speechSynthesis.speak(u); } catch (e) { flash("Read aloud isn't supported in this browser."); } };
const isPaid = (t) => !!done[t.id] || t.pay === "Paid", fm = (n) => Math.round(n).toLocaleString();
const finItems = todayTasks.filter((t) => t.amt != null), sumOf = (a) => a.reduce((x, t) => x + baseAmt(t, baseCur), 0);
const finTotal = { n: finItems.length, sum: sumOf(finItems), paid: sumOf(finItems.filter(isPaid)), pend: sumOf(finItems.filter((t) => !isPaid(t))) }, finAllPend = sumOf(tasks.filter((t) => t.amt != null && !isPaid(t)));
const monthKey = todayNow.slice(0, 7);
const fRows = [...ledger.filter((l) => l.date.startsWith(monthKey)).map((l) => ({ k: l.id, name: l.name, amt: l.amt, inc: l.inc, credit: l.credit, led: true })), ...tasks.filter((t) => t.amt != null && (t.date || "").startsWith(monthKey)).map((t) => ({ k: t.id, name: t.title, amt: baseAmt(t, baseCur), inc: false, credit: !!t.credit, rcpt: t.rcpt }))];
const totInc = fRows.filter((r) => r.inc).reduce((a, r) => a + r.amt, 0), totExp = fRows.filter((r) => !r.inc).reduce((a, r) => a + r.amt, 0), net = totInc - totExp;
const credUsed = Math.max(0, creditOpen + fRows.filter((r) => !r.inc && r.credit).reduce((a, r) => a + r.amt, 0) - creditPaid);
const bPct = budget > 0 ? Math.min(100, Math.round((totExp / budget) * 100)) : 0, cPct = Math.min(100, Math.round((credUsed / CREDIT_LIMIT) * 100));
const addTx = () => { if (!txf.name.trim() || !(+txf.amt > 0)) { flash("Enter a name and an amount"); return; } setLedger((l) => [...l, { id: "L" + Date.now(), name: txf.name.trim(), amt: +txf.amt, inc: txf.inc, credit: !txf.inc && txf.credit, date: todayNow }]); setTxf({ name: "", amt: "", inc: false, credit: false }); flash("Added to Finance overview"); };
const deleteTaskItems = (item, scope = "one") => {
  const all = [...extras, ...backlog];
  const targets = taskSeriesTargets(all, item, scope);
  if (!targets.length) return;
  const scheduled = extras.filter((task) => targets.some((target) => target.id === task.id));
  const unassigned = backlog.filter((task) => targets.some((target) => target.id === task.id));
  const ids = targets.map((target) => target.id);
  const removedDone = {};
  ids.forEach((id) => { if (done[id]) removedDone[id] = done[id]; });
  const removedSkipped = {};
  ids.forEach((id) => { if (skipped[id]) removedSkipped[id] = skipped[id]; });
  setExtras((items) => removeTaskTargets(items, targets));
  setBacklog((items) => removeTaskTargets(items, targets));
  setDone((records) => {
    const next = { ...records };
    ids.forEach((id) => delete next[id]);
    return next;
  });
  setSkipped((records) => {
    const next = { ...records };
    ids.forEach((id) => delete next[id]);
    return next;
  });
  setTouched((items) => items.filter((id) => !ids.includes(id)));
  setEd(null);
  setDeleteChoice(null);
  startSnack(
    targets.length === 1 ? "Deleted " + item.title : "Deleted " + targets.length + " occurrences",
    () => {
      setExtras((items) => [...items, ...scheduled.filter((task) => !items.some((existing) => existing.id === task.id))]);
      setBacklog((items) => [...items, ...unassigned.filter((task) => !items.some((existing) => existing.id === task.id))]);
      setDone((records) => ({ ...records, ...removedDone }));
      setSkipped((records) => ({ ...records, ...removedSkipped }));
    },
  );
};
const openDeleteChoice = (item) => {
  if (!item) return;
  if (isLocked(item.id) && !confirm("Delete this completed past item? This removes its completed record too.")) return;
  setEd(null);
  if (item.seriesId) setDeleteChoice(item);
  else deleteTaskItems(item, "one");
};
const addCheck = () => { if (!chkIn.trim()) return; setChecks((c) => [...c, { id: "c" + Date.now(), text: chkIn.trim().slice(0, 40), list: chkList, done: false }]); setChkIn(""); };
const toggleCheck = (it) => { setChecks((c) => c.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x))); if (!it.done) startSnack("\u201c" + it.text + "\u201d completed", () => setChecks((c) => c.map((x) => (x.id === it.id ? { ...x, done: false } : x)))); };
const delCheck = (it) => { setChecks((c) => c.filter((x) => x.id !== it.id)); startSnack("Deleted \u201c" + it.text + "\u201d", () => setChecks((c) => [...c, it])); };
const delHist = (items) => { if (!items.length) return; const tI = items.filter((i) => i.kind === "task").map((i) => i.id), nI = items.filter((i) => i.kind === "alert").map((i) => i.id), sT = extras.filter((t) => tI.includes(t.id)), sN = notifLog.filter((n) => nI.includes(n.id)), sD = {}; tI.forEach((id) => { if (done[id]) sD[id] = done[id]; }); setExtras((e) => e.filter((t) => !tI.includes(t.id))); setNotifLog((l) => l.filter((n) => !nI.includes(n.id))); setDone((d) => { const n = { ...d }; tI.forEach((id) => delete n[id]); return n; }); startSnack(items.length === 1 ? "Deleted \u201c" + items[0].text + "\u201d" : "Deleted " + items.length + " items", () => { setExtras((e) => [...e, ...sT]); setNotifLog((l) => [...l, ...sN]); setDone((d) => ({ ...d, ...sD })); }); };
const payCredit = () => { const v = +cpAmt; if (!(v > 0)) { flash("Enter a payment amount"); return; } if (v > credUsed) { flash("Payment is more than the credit balance"); return; } setCreditPaid((x) => x + v); setCpAmt(""); flash("Credit payment recorded"); };
const getRate = () => { fetch("https://open.er-api.com/v6/latest/" + mCur).then((r) => r.json()).then((d) => { const v = d.rates && d.rates[baseCur]; if (v) { setMRate(String(+v.toFixed(4))); flash("Live rate loaded"); } else flash("Rate not available. Enter it manually."); }).catch(() => flash("You're offline. Enter the rate manually.")); };
const shareToday = () => { const L = todayTasks.map((t) => (t.t != null ? fmt(t.t) + " " : "") + t.title + (done[t.id] ? " \u2713" : "")); window.open("https://wa.me/?text=" + encodeURIComponent("ZenSchedule \u00b7 " + selDate + "\n" + (L.join("\n") || "No tasks")), "_blank"); };
const backupJson = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([localStorage.getItem(LS_KEY) || "{}"], { type: "application/json" })); a.download = "zenschedule-backup-" + todayNow + ".json"; document.body.appendChild(a); a.click(); a.remove(); };
const restoreJson = (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return; f.text().then((tx) => { const o = JSON.parse(tx); if (!o || typeof o !== "object") throw 0; const d = migrate(o, makeMigrationDefaults(todayNow)); applyData(d); localStorage.setItem(LS_KEY, JSON.stringify(d)); flash("Backup restored"); }).catch(() => flash("That isn't a valid ZenSchedule backup")); };
const clearAll = () => { if (confirm("Delete ALL ZenSchedule data on this device? This can't be undone.")) { localStorage.removeItem(LS_KEY); localStorage.removeItem(LAST_ACTIVE_KEY); localStorage.removeItem(MISSED_PENDING_KEY); location.reload(); } };
const toggleHabit = (id) => setHabits((hs) => hs.map((h) => (h.id === id ? { ...h, log: h.log.includes(todayNow) ? h.log.filter((d) => d !== todayNow) : [...h.log, todayNow] } : h)));
const addHabit = () => { if (!hName.trim()) return; setHabits((h) => [...h, { id: "h" + Date.now(), name: hName.trim().slice(0, 30), log: [] }]); setHName(""); };
const addGoal = () => { if (!gForm.name.trim() || !(+gForm.target > 0)) { flash("Enter a goal name and target amount"); return; } const target = +gForm.target, take = Math.min(surplus, target); setGoals((g) => [...g, { id: "g" + Date.now(), name: gForm.name.trim().slice(0, 30), target, saved: take }]); if (take > 0) { setSurplus((x) => x - take); flash(fm(take) + " allocated from Unallocated Surplus"); } setGForm({ name: "", target: "" }); };
const allocGoal = (id) => { const v = +gAdd[id]; if (!(v > 0)) { flash("Enter an amount to save"); return; } const i0 = goals.findIndex((g) => g.id === id), order = [...goals.slice(i0), ...goals.slice(0, i0)], add = {}; let left = v; for (const g of order) { if (left <= 0) break; const put = Math.min(Math.max(0, g.target - g.saved), left); if (put > 0) { add[g.id] = put; left -= put; } } setGoals((gs) => gs.map((g) => (add[g.id] ? { ...g, saved: Math.min(g.target, g.saved + add[g.id]) } : g))); if (left > 0.005) setSurplus((x) => x + left); setGAdd((a) => ({ ...a, [id]: "" })); const moved = order.filter((g) => add[g.id] && g.id !== id).map((g) => g.name); flash(left > 0.005 ? "All goals are full. " + fm(left) + " added to Unallocated Surplus" : moved.length ? "Overflow moved to: " + moved.join(", ") : "Savings added"); };
const compressImg = (file) => new Promise((res) => { const fr = new FileReader(); fr.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 800 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", 0.6)); }; im.onerror = () => res(""); im.src = fr.result; }; fr.onerror = () => res(""); fr.readAsDataURL(file); });
const pickRc = async (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return; const d = await compressImg(f); if (d) setMRc(d); else flash("Couldn't read that image"); };
const enableNotif = () => { if (!("Notification" in window)) { flash("Notifications aren't supported in this browser."); return; } Notification.requestPermission().then((r) => { setNotifOn(r === "granted"); flash(r === "granted" ? "Notifications enabled" : "Notifications blocked. Allow them in site settings."); }); };
const PAL = ["#0084FF", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#EC4899", "#14B8A6"];
const expBy = Object.entries(fRows.filter((r) => !r.inc).reduce((m, r) => { m[r.name] = (m[r.name] || 0) + r.amt; return m; }, {})).sort((a, b) => b[1] - a[1]);
const catBy = Object.entries(tasks.filter((t) => (t.date || "").startsWith(monthKey)).reduce((m, t) => { m[t.cat] = (m[t.cat] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
const pie = (() => { let a = 0; return expBy.map(([n, v], i) => { const st = (a / totExp) * 100; a += v; return PAL[i % 7] + " " + st + "% " + (a / totExp) * 100 + "%"; }).join(","); })();
const fmtAmt = (t) => (t.cur || baseCur) + " " + t.amt.toLocaleString() + (t.cur !== baseCur ? " \u2248 " + baseCur + " " + Math.round(t.amt * (t.rate || 1)).toLocaleString() : "") + " \u00b7 " + (isPaid(t) ? "Paid" : "Pending");
const isTS = (t) => t.cat === "Health" || /med|pill|vitamin|breakfast|lunch|dinner|meal/i.test(t.title);
const dueNow = (t) => t.date === todayNow && !done[t.id] && nowMin >= t.t - 15 && nowMin <= t.t + 60;
const clash = {}; todayTasks.forEach((t) => { clash[t.t] = (clash[t.t] || 0) + 1; });
const dCounts = taskStatusCounts(todayTasks, done, skipped, { today: todayNow, nowMin });
const dDone = dCounts.done, dSkipped = dCounts.skipped, dOverdue = dCounts.overdue;
const dTot = dCounts.done + dCounts.skipped + dCounts.denominator;
const dPct = dCounts.done + dCounts.denominator ? Math.round((dCounts.done / (dCounts.done + dCounts.denominator)) * 100) : 0;
const statusOf = (t) => taskStatus(t, done, skipped, { today: todayNow, nowMin });
const BADGES = (t) => {
  const status = statusOf(t);
  return (
    <>
      {isLocked(t.id) && <Badge tone="neutral">{"\ud83d\udd12"} Locked</Badge>}
      {status === "Overdue" && <Badge tone="danger">Overdue</Badge>}
      {status === "Skipped" && <Badge tone="neutral">Skipped</Badge>}
      {clash[t.t] > 1 && <Badge tone="warn">{"\u26a0"} Time conflict</Badge>}
      {t.dur > 0 && t.t != null && <Badge tone="neutral">{"\u2192"} {fmt(t.t + t.dur)}</Badge>}
      {t.cat === "Home" && t.t != null && homeClashes(t.date, t.t, t.id).length > 0 && <Badge tone="warn">{"\u26a0"} Home clash</Badge>}
      {t.amt != null && <Badge tone="success">{fmtAmt(t)}</Badge>}
      {isTS(t) && <span className={"inline-block align-middle" + (dueNow(t) ? " zs-ring" : "")}><Bell size={11} color={dueNow(t) ? C.red : C.am} /></span>}
    </>
  );
};
const wd = (clock.getDay() + 6) % 7;
const alarm = [...tasks.filter((t) => t.t != null && t.date && !done[t.id] && !skipped[t.id] && !off[t.cat]).map((t) => ({ key: t.id + todayNow, title: t.title, notes: t.notes || "", at: t.t, mins: (new Date(t.date + "T00:00:00").getTime() + t.t * 60000 - clock.getTime()) / 60000, lead: remOf(t), kind: isTS(t) ? "Reminder" : "Task" })), ...notifs.map((n) => ({ key: n.id + n.date, title: n.title, notes: "", at: n.t, mins: (new Date(n.date + "T00:00:00").getTime() + n.t * 60000 - clock.getTime()) / 60000, lead: 0, kind: "Notification" })), ...(off.Health ? [] : doses.filter((m) => (freq[m.id] || m.days)[wd] && !taken[m.id + "|" + todayNow]).map((m) => ({ key: m.id + todayNow, title: m.name + " " + m.dose, notes: m.meal, at: m.at, mins: m.at - nowMin, lead: 30, kind: "Medication" })))].find((a) => a.mins <= a.lead && a.mins >= -60 && !(snz[a.key] > nowMin) && !dis[a.key]);
const alarmTimeText = alarm && (alarm.mins < 0
  ? hm(Math.ceil(Math.abs(alarm.mins))) + " overdue"
  : alarm.mins <= 0
    ? "Due now"
    : (alarm.mins < 60 ? Math.ceil(alarm.mins) + "m" : hm(Math.ceil(alarm.mins))) + " left");
const buildReminderEvents = useMemo(() => (after, through) => {
  const events = [];
  const addEvent = (key, title, kind, body, date, minutes) => {
    const whenDate = new Date(date + "T00:00:00");
    whenDate.setMinutes(minutes);
    const when = whenDate.getTime();
    if (when > after && when <= through) {
      events.push({
        key, title, kind, body, when,
        date: isoOf(whenDate),
        minutes: whenDate.getHours() * 60 + whenDate.getMinutes(),
      });
    }
  };
  tasks.forEach((task) => {
    if (task.t == null || !task.date || done[task.id] || skipped[task.id] || off[task.cat]) return;
    const lead = task.rem != null ? task.rem : remDef[task.cat === "Fitness" ? "Health" : task.cat] || 30;
    addEvent(task.id + todayNow, task.title, task.cat === "Health" || /med|pill|vitamin|breakfast|lunch|dinner|meal/i.test(task.title) ? "Reminder" : "Task", task.notes, task.date, task.t - lead);
  });
  notifs.forEach((notification) =>
    addEvent(notification.id + notification.date, notification.title, "Notification", "", notification.date, notification.t));

  if (!off.Health) {
    const day = new Date(after);
    day.setHours(0, 0, 0, 0);
    const lastDay = new Date(through);
    lastDay.setHours(0, 0, 0, 0);
    for (; day <= lastDay; day.setDate(day.getDate() + 1)) {
      const date = isoOf(day);
      const weekday = (day.getDay() + 6) % 7;
      doses.forEach((medication) => {
        if (!(freq[medication.id] || medication.days)[weekday] || taken[medication.id + "|" + date]) return;
        addEvent(medication.id + date, medication.name + " " + medication.dose, "Medication", medication.meal, date, medication.at - 30);
      });
    }
  }
  return events;
}, [tasks, notifs, done, skipped, off, remDef, doses, freq, taken, todayNow]);
useEffect(() => {
  if (missedApplied.current) return;
  missedApplied.current = true;
  if (pageMissedReminders === null) {
    const through = Date.now();
    const after = readLastActive();
    const queued = readPendingMissed();
    const found = missedRemindersBetween(
      buildReminderEvents(after, through),
      after,
      through,
      new Set(notifLog.map((entry) => entry.key).filter(Boolean)),
    );
    pageMissedReminders = [...queued, ...found].filter((event, index, events) =>
      events.findIndex((candidate) => candidate.key === event.key) === index);
    if (pageMissedReminders.length) {
      const missedRows = pageMissedReminders.map((event) => ({
        id: "missed-" + event.key, key: event.key, d: event.date, title: event.title,
        kind: event.kind, at: fmt(event.minutes), missed: true,
      }));
      try {
        const saved = JSON.parse(localStorage.getItem(LS_KEY) || "{}");
        const entries = Array.isArray(saved.notifLog) ? saved.notifLog : [];
        const known = new Set(entries.map((entry) => entry.key).filter(Boolean));
        localStorage.setItem(MISSED_PENDING_KEY, JSON.stringify(pageMissedReminders));
        localStorage.setItem(LS_KEY, JSON.stringify({
          ...saved,
          notifLog: [...entries, ...missedRows.filter((entry) => !known.has(entry.key))].slice(-100),
        }));
      } catch (error) {
        flash("Missed reminders could not be saved: " + (error.message || "storage unavailable"));
      }
    }
    saveLastActive(through);
  }
  if (!pageMissedReminders.length) return;
  setMissedList(pageMissedReminders);
  setMissedOpen(true);
  pageMissedReminders.forEach((event) => { logSeen.current[event.key] = 1; });
  setNotifLog((entries) => {
    const known = new Set(entries.map((entry) => entry.key).filter(Boolean));
    const newEntries = pageMissedReminders.filter((event) => !known.has(event.key)).map((event) => ({
      id: "missed-" + event.key, key: event.key, d: event.date, title: event.title,
      kind: event.kind, at: fmt(event.minutes), missed: true,
    }));
    return [...entries, ...newEntries].slice(-100);
  });
}, [buildReminderEvents, notifLog]);
useEffect(() => {
  const markActive = () => {
    if (document.hidden) return;
    saveLastActive(Date.now());
  };
  const onPageHide = () => saveLastActive(Date.now());
  const interval = setInterval(markActive, 60000);
  document.addEventListener("visibilitychange", markActive);
  window.addEventListener("pagehide", onPageHide);
  return () => {
    clearInterval(interval);
    document.removeEventListener("visibilitychange", markActive);
    window.removeEventListener("pagehide", onPageHide);
  };
}, []);
useEffect(() => {
  let cancelled = false;
  const syncTriggers = async () => {
    if (!("serviceWorker" in navigator)) {
      setTriggerStatus("Service workers are unavailable in this browser.");
      return;
    }
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        if (!cancelled) setTriggerStatus("No active service worker; reminders will be checked when the app opens.");
        return;
      }
      const supported = typeof window.TimestampTrigger === "function" &&
        typeof registration.showNotification === "function" &&
        typeof registration.getNotifications === "function";
      if (!supported) {
        setTriggerStatus("This browser does not support Notification Triggers.");
        return;
      }
      if (!("Notification" in window)) {
        setTriggerStatus("Browser notifications are unavailable.");
        return;
      }
      if (!notifOn || Notification.permission !== "granted") {
        await syncNotificationTriggers(registration, [], window.TimestampTrigger);
        setTriggerStatus("Enable browser notifications to use scheduled triggers.");
        return;
      }
      const now = Date.now();
      const result = await syncNotificationTriggers(
        registration,
        buildReminderEvents(now, now + 30 * 24 * 60 * 60 * 1000),
        window.TimestampTrigger,
        now,
      );
      if (!cancelled) setTriggerStatus(`${result.scheduled} reminder triggers queued by this browser.`);
    } catch (error) {
      if (!cancelled) setTriggerStatus(`Trigger scheduling failed: ${error.message || "unknown error"}. In-app and next-open reminders remain available.`);
    }
  };
  syncTriggers();
  navigator.serviceWorker?.addEventListener("controllerchange", syncTriggers);
  return () => {
    cancelled = true;
    navigator.serviceWorker?.removeEventListener("controllerchange", syncTriggers);
  };
}, [buildReminderEvents, notifOn, perm]);
useEffect(() => { if (alarm && autoRead) speak(readText(alarm)); }, [alarm && alarm.key, autoRead]);
useEffect(() => { if (!notifOn || !alarm || notifSeen.current[alarm.key] || !document.hidden || !("Notification" in window) || Notification.permission !== "granted") return; notifSeen.current[alarm.key] = 1; const o = { body: readText(alarm), tag: "zs-trigger:" + alarm.key, icon: "icon-192.png", requireInteraction: true, data: { when: Date.now() + (alarm.mins - alarm.lead) * 60000 } }; const show = async () => { try { const registration = navigator.serviceWorker && navigator.serviceWorker.getRegistration ? await navigator.serviceWorker.getRegistration() : null; await showReminderNotification(registration, "ZenSchedule \u00b7 " + alarm.kind, o, window.Notification); } catch (error) { flash("Couldn't show the reminder notification: " + (error.message || "unknown error")); } }; show(); }, [alarm && alarm.key, clock.getMinutes()]);
useEffect(() => { if (!alarm || logSeen.current[alarm.key]) return; logSeen.current[alarm.key] = 1; setNotifLog((l) => [...l, { id: Date.now(), key: alarm.key, d: todayNow, title: alarm.title, kind: alarm.kind, at: fmt(alarm.at) }].slice(-100)); }, [alarm && alarm.key]);
const buildRows = () => ({
  sched: [["ID", "Category", "Title", "Notes", "Date", "Time", "Priority", "Status", "Completed on", "Amount (base)"], ...[...tasks, ...backlog].map((t) => {
    const status = taskStatus(t, done, skipped, { today: todayNow, nowMin });
    return [t.id, t.cat, t.title, t.notes || "", t.date || "", t.t != null ? fmt(t.t) : "", t.pri || "", status, done[t.id] || "", t.amt != null ? baseCur + " " + (t.amt * (t.rate || 1)).toFixed(2) + (t.cur !== baseCur ? " (" + t.cur + " " + t.amt + " @ " + t.rate + ")" : "") + " \u00b7 " + (isPaid(t) ? "Paid" : "Pending") : ""];
  })],
  fin: [["Type", "Name", "Amount (" + baseCur + ")", "Payment", "Month"], ...fRows.map((r) => [r.inc ? "Income" : "Expense", r.name, r.amt.toFixed(2), r.credit ? "Credit" : "", monthKey]), ["Total income", "", totInc.toFixed(2), "", monthKey], ["Total expenses", "", totExp.toFixed(2), "", monthKey], ["Net balance", "", net.toFixed(2), "", monthKey], ["Monthly budget", "", budget.toFixed(2), Math.round((totExp / (budget || 1)) * 100) + "% used", monthKey]],
  med: [["Medication", "Dose", "Meal", "Time", "Days", "Supply", "Fasting lab", "Doses taken (dates)", "Consult follow-up", "Consult note"], ...doses.map((m) => [m.name, m.dose, m.meal, fmt(m.at), DAYS.filter((d, i) => (freq[m.id] || m.days)[i]).join("/"), m.day + "/" + m.total + " days (" + Math.max(0, m.total - m.day) + " left)", m.fasting ? "Yes" : "No", Object.keys(taken).filter((k) => k.startsWith(m.id + "|")).map((k) => k.split("|")[1]).join(" "), consultState[m.id] ? (consultState[m.id].follow ? "Yes" : "No") : "", (consultState[m.id] && consultState[m.id].note) || ""])]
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
const QUICK = [["Take Vitamins", "HC"], ["Lunch", "PT"], ["Pay Bill", "FI"], ["Call Doctor", "HC"], ["Water Plants", "HM"], ["Workout", "FN"]];
const vctx = (id, orig) => { const n = new Date(); return { today: isoOf(n), nowMin: n.getHours() * 60 + n.getMinutes(), items: allItems, id, orig }; };
const cliBase = () => preview ? validate(preview.cat, { title: preview.title, date: preview.date || selDate, time: toMin(preview.time) }, vctx(null)) : (cli || "").trim() ? validate("Personal", { title: (cli || "").trim(), date: selDate }, vctx(null)) : {};
const cliCheck = () => { const e = cliBase(); if (preview && preview.time && toMin(preview.time) == null) e.time = "Time must be a valid HH:MM (00:00 to 23:59)";
if (preview && preview.dateBad) e.date = "Date must be DDMMMYY, e.g. 14oct26";
if (preview && preview.dur !== undefined && (preview.dur < 1 || preview.dur > 720)) e.dur = "Duration must be 1 to 720 minutes";
if (preview && preview.prBad) e.pr = "Priority must be High, Medium or Low";
if (preview && preview.notes && preview.notes.length > LIM.notes) e.notes = "Notes are too long (max " + LIM.notes + " characters)";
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
const mAll = validate(CODES[mCode], mData, vctx(null));
const mErrs = mTried ? mAll : { date: mAll.date, time: mAll.time, ...(mTitle ? { title: mAll.title } : {}), ...(mNotes ? { notes: mAll.notes } : {}), ...(mNum ? { qty: mAll.qty } : {}) };
const mBlocked = mTried ? Object.keys(mAll).length > 0 : !!(mAll.date || mAll.time);
const edErrs = ed ? { ...validate(ed.cat, { title: ed.title, notes: ed.notes, date: ed.date, time: ed.sched ? +ed.hh * 60 + +ed.mm : null }, vctx(ed.item.id, { date: ed.item.date, t: ed.item.t })), ...(ed.sched && ed.dur !== "" && !(+ed.dur >= 1 && +ed.dur <= 720) ? { dur: "Duration must be 1 to 720 minutes" } : {}) } : {};
const confirmManual = () => {
setMTried(true);
if (Object.keys(validate(CODES[mCode], mData, vctx(null))).length) return;
if (dfErr || endErr || durErr) { flash(dfErr || endErr || durErr); return; }
if (mCode === "FI" && +mAmt > 0 && mCur !== baseCur && !(+mRate > 0)) { flash("Enter the exchange rate for " + mCur); return; }
const remV = mRem === "default" ? undefined : mRem === "custom" ? +mRemC || undefined : +mRem;
const repN = !mAlreadyDid && mCode === "HM" && mSched && choreRe.test(mTitle) ? (mRep === "daily" ? 7 : mRep === "weekly" ? 4 : 1) : 1;
if (burnout) setTimeout(() => flash("Consider adding a rest day to avoid over-exertion"), 1800);
if (mCode === "FI" && mRepM && mSched && !mAlreadyDid) { const ex = { ...(remV ? { rem: remV } : {}), ...(+mAmt > 0 ? { amt: +mAmt, cur: mCur, rate: mCur === baseCur ? 1 : +mRate, pay: "Pending", credit: mCredit } : {}) }; const seriesId = "SR-" + Date.now().toString(36); setExtras((e) => { const created = []; for (let k = 0; k < 6; k++) { const id = nextId("FI", [...e, ...created]); created.push({ id, cat: "Finance", title: mTitle.trim(), notes: mNotes.trim(), t: mTime, flex: false, date: addMon(mDate, k), pri: mPri, seriesId, ...ex }); } return [...e, ...created]; }); flash("6 monthly bills scheduled"); } else if (repN > 1) { const step = mRep === "daily" ? 1 : 7; const seriesId = "SR-" + Date.now().toString(36); setExtras((e) => { const created = []; for (let k = 0; k < repN; k++) { const id = nextId("HM", [...e, ...created]); created.push({ id, cat: "Home", title: mTitle.trim(), notes: mNotes.trim(), t: mTime, flex: false, date: addDays(mDate, k * step), pri: mPri, seriesId, ...(remV ? { rem: remV } : {}) }); } return [...e, ...created]; }); flash(repN + " " + mRep + " chores scheduled"); } else
create({ code: mCode, title: mTitle.trim(), notes: [mNotes.trim(), mNum && "Qty " + mNum].filter(Boolean).join(" \u00b7 "), date: mDate, time: mSched ? +mHH * 60 + +mMM : null, pri: mPri, completed: mAlreadyDid, extra: { ...(remV ? { rem: remV } : {}), ...(mCode === "FN" ? { dur: durEff, heavy: mHeavy } : mSched ? { dur: durEff } : {}), ...(mCode === "FI" && +mAmt > 0 ? { amt: +mAmt, cur: mCur, rate: mCur === baseCur ? 1 : +mRate, pay: mPay, credit: mCredit, ...(mRc ? { rcpt: mRc } : {}) } : {}) } });
setManual(false); setMRem("default"); setMRemC(""); setMPay("Pending"); setMCredit(false); setMRepM(false); setMRc(""); setMRep("once"); setMDur(""); setMEndS(""); setDurCustom(false); try { localStorage.removeItem("zs_draft"); } catch (e) {} setMHeavy(true); setMAmt(""); setMRate(""); setMTitle(""); setMNotes(""); setMNum(""); setMCode("PT"); setMPri("Medium"); setMSched(true); setMAlreadyDid(false); setMKeys(false); setMDate(todayNow); setMTried(false);
};
const openEd = (item, mode) => {
  if (isLocked(item.id) && !confirm("Unlock this past completed item and edit it?")) return;
  if (isLocked(item.id)) setDone((d) => { const n = { ...d }; delete n[item.id]; return n; });
  setEd({ item, mode, title: item.title, notes: item.notes || "", cat: item.cat, pri: item.pri || "Medium", date: item.date || todayNow, hh: item.t != null ? fmt(item.t).slice(0, 2) : "09", mm: item.t != null ? String(Math.floor(+fmt(item.t).slice(3) / 5) * 5).padStart(2, "0") : "00", sched: item.t != null || mode === "resched", dur: item.dur ? String(item.dur) : "" });
};
const saveEdit = () => {
const { item, title, notes, cat, pri, date, hh, mm, sched, dur } = ed;
const errs = Object.values(edErrs);
if (errs.length) { flash(errs[0]); return; }
const moved = sched && (+hh * 60 + +mm !== item.t || (date || todayNow) !== item.date);
if (moved && done[item.id]) setDone((d) => { const x = { ...d }; delete x[item.id]; return x; });
setTouched((x) => (x.includes(item.id) ? x : [...x, item.id]));
const n = { ...item, title: title.trim(), notes, cat, pri, date };
if (sched && +dur > 0) n.dur = +dur; else delete n.dur;
const isTask = item.t != null;
if (sched) {
n.t = +hh * 60 + +mm; n.flex = false; n.date = date || todayNow;
if (isTask) setExtras((e) => e.map((x) => (x.id === item.id ? n : x)));
else { setBacklog((b) => b.filter((x) => x.id !== item.id)); setExtras((e) => [...e, n]); }
} else {
delete n.t; delete n.flex;
if (isTask) { setExtras((e) => e.filter((x) => x.id !== item.id)); setBacklog((b) => [...b, n]); }
else setBacklog((b) => b.map((x) => (x.id === item.id ? n : x)));
}
setEd(null); flash(item.id + (sched ? " scheduled for " + n.date + " " + fmt(n.t) : " moved to backlog"));
};
const onFile = async (e) => {
const f = e.target.files[0]; e.target.value = "";
if (!f) return;
setScan({ stage: "busy", mode: scan.mode, progress: 0 });
try {
const big = await scale(f, 1600), small = await scale(f, 160);
const T = await loadTess();
const { data } = await T.recognize(big, "eng", { logger: (m) => { if (m.status === "recognizing text") setScan((s) => ({ ...s, progress: Math.round(m.progress * 100) })); } });
const text = data.text.trim();
setScan((s) => ({ ...s, stage: "done", img: small, text, res: analyze(text, s.mode) }));
} catch (err) { setScan((s) => ({ ...s, stage: "error", err: err.message || "Could not read this image." })); }
};
const saveScan = () => {
create({ code: scan.res.code, title: scan.res.title, notes: scan.res.summary, extra: { text: scan.text, img: scan.img } });
setScan(null); setTab("agenda"); setDrawer(true);
};
const press = (k) => setMNum((v) => (k === "C" ? "" : k === "\u232b" ? v.slice(0, -1) : (v + k).slice(0, 8)));
const quickAdd = () => { const n = new Date(); setMDate(isoOf(n)); { let h = n.getHours(), mi = Math.ceil(n.getMinutes() / 15) * 15; if (mi >= 60) { mi = 0; h = (h + 1) % 24; if (h === 0) setMDate(addDays(isoOf(n), 1)); } setMHH(p2(h)); setMMM(p2(mi)); } setMSched(true); setMAlreadyDid(false); setMMode("form"); setMTried(false); setManual(true); };
const anySheetOpen = Boolean(locked || navO || cal || secs || ed || deleteChoice || scan || consult || manual || dOpen || medSheet || emgO || vitO || histO || chkO || missedOpen || notifO || priSheet || rcView || hgO || micHelp || vp);
const areaFinanceFormOpen = tab === "areas" && !off.Finance;

const ios = plat === "ios";
const frame = !REAL;
const topBar = { background: C.bg, zIndex: 25, borderBottom: ios ? "0.5px solid var(--hair)" : "none", boxShadow: ios ? "none" : "0 2px 6px rgba(0,0,0,.55)" };
const navBar = { zIndex: 25, height: "calc(var(--nh) + var(--sab))", borderTop: ios ? "0.5px solid var(--hair)" : "none", boxShadow: ios ? "none" : "0 -2px 8px rgba(0,0,0,.5)" };
const vars = { "--sb": frame ? (ios ? "54px" : "30px") : "env(safe-area-inset-top, 0px)", "--hh": "52px", "--nh": ios ? "50px" : "64px", "--sab": frame ? (ios ? "24px" : "14px") : "env(safe-area-inset-bottom, 0px)", "--top": "calc(var(--sb) + var(--hh))" };
const rootStyle = frame ? { ...vars, width: 390, height: 784, background: C.bg, borderRadius: ios ? 48 : 30, border: (ios ? 8 : 6) + "px solid var(--frame)" } : { ...vars, position: "fixed", inset: 0, background: C.bg };
const navs = [["agenda", "Agenda", CalendarClock], ["cli", "CLI Add", Terminal], ["health", "Health", HeartPulse], ["areas", "Areas", LayoutGrid]];
const hh = String(clock.getHours()).padStart(2, "0") + ":" + String(clock.getMinutes()).padStart(2, "0");

const stripDays = Array.from({ length: 15 }, (_, index) => addDays(selDate, index - 7));
const selectedDay = new Date(selDate + "T00:00:00");
const selectedDateLabel = selDate === todayNow
  ? "Today"
  : `${selectedDay.toLocaleDateString("en-GB", { weekday: "short" })}, ${selectedDay.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
const stripTasksByDate = useMemo(() => {
  const grouped = {};
  tasks.forEach((task) => {
    if (task.date && !off[task.cat]) (grouped[task.date] = grouped[task.date] || []).push(task);
  });
  return grouped;
}, [tasks, off]);
const dots = (date, selected, byDate = stripTasksByDate) => {
  const items = (byDate[date] || []).slice().sort(byPriority);
  return (
    <span className="flex h-2 items-center gap-0.5">
      {items.slice(0, 3).map((task, index) => (
        <span key={index} className="h-1.5 w-1.5 rounded-full" style={{ background: selected ? "#fff" : PRI_COL[task.pri || "Medium"] }} />
      ))}
      {items.length > 3 && <span className="text-[9px] font-bold leading-none" style={{ color: selected ? "#fff" : C.t2 }}>+{items.length - 3}</span>}
    </span>
  );
};
useEffect(() => {
  const selectedTile = stripRef.current?.querySelector(`[data-date="${selDate}"]`);
  if (!selectedTile) return;
  const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  selectedTile.scrollIntoView({ behavior, block: "nearest", inline: "center" });
}, [selDate]);
const hiddenSections = Object.values(off).some(Boolean);
const dateBar = (
<div className="space-y-1">
  <div className="flex h-11 items-center justify-between gap-2">
    <div className="min-w-0">
      <p className="truncate" style={{ fontSize: "var(--fs-lg)", fontWeight: 700 }}>
        {selectedDateLabel}
      </p>
      <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>{selDate.slice(0, 4)}</p>
    </div>
    <div className="flex shrink-0 items-center gap-0.5">
      <IconButton
        icon={CalendarDays}
        label="Open calendar"
        onClick={() => { setCal({ y: +selDate.slice(0, 4), m: +selDate.slice(5, 7) - 1, view: "month", pick: "sel", wk: selDate }); setCalDay(selDate); }}
      />
      {tab === "agenda" && <IconButton icon={hiddenSections ? EyeOff : Eye} label="Show or hide sections" onClick={() => setSecs(true)} />}
      {selDate !== todayNow && <Button variant="secondary" size="sm" onClick={() => setSelDate(todayNow)}>Today</Button>}
    </div>
  </div>
  <div
    ref={stripRef}
    className="flex min-w-0 gap-1.5 overflow-x-auto px-3"
    style={{
      scrollSnapType: "x mandatory",
      scrollPaddingInline: 12,
      scrollbarWidth: "none",
      WebkitOverflowScrolling: "touch",
      maskImage: "linear-gradient(to right, transparent, black 12px, black calc(100% - 12px), transparent)",
      WebkitMaskImage: "linear-gradient(to right, transparent, black 12px, black calc(100% - 12px), transparent)",
    }}
  >
    {stripDays.map((date) => {
      const selected = date === selDate;
      const isToday = date === todayNow;
      return (
        <button
          key={date}
          data-date={date}
          onClick={() => setSelDate(date)}
          aria-label={date}
          aria-pressed={selected}
          className="flex shrink-0 flex-col items-center justify-center"
          style={{
            width: 48,
            minWidth: 48,
            height: 60,
            minHeight: 60,
            borderRadius: 14,
            scrollSnapAlign: "center",
            background: selected ? "var(--blue)" : "var(--card)",
            color: selected ? "#fff" : "var(--t1)",
            boxShadow: isToday && !selected ? "inset 0 0 0 1.5px var(--blue)" : "none",
          }}
        >
          <span style={{ color: selected ? "rgba(255,255,255,.8)" : "var(--t2)", fontSize: "var(--fs-xs)" }}>
            {DAYS[(new Date(date + "T00:00:00").getDay() + 6) % 7]}
          </span>
          <span className="tabular-nums" style={{ color: selected ? "#fff" : "var(--t1)", fontSize: "var(--fs-md)", fontWeight: 700 }}>
            {date.slice(8)}
          </span>
          {dots(date, selected)}
        </button>
      );
    })}
  </div>
</div>
);
const agendaChips = (
<div className="flex items-center gap-2 pb-2">
<div className="flex-1 min-w-0 flex gap-2 overflow-x-auto">
{agendaCats.length > 0 && <Chip size="sm" on={!selCat} onClick={() => setACat(null)}>All {todayTasks.filter((t) => !done[t.id] && !skipped[t.id]).length || "\u2713"}</Chip>}
{agendaCats.map(([c, n]) => <Chip key={c} size="sm" on={selCat === c} onClick={() => setACat(selCat === c ? null : c)}>{c} {n || "\u2713"}</Chip>)}
</div>
<OverflowMenu
  icon={ArrowUpDown}
  label={`Sort: ${sortPri ? "Priority" : "Time"}`}
  items={[
    { label: "Time", icon: sortPri ? undefined : Check, onClick: () => setSortPri(false) },
    { label: "Priority", icon: sortPri ? Check : undefined, onClick: () => setSortPri(true) },
  ]}
/>
</div>
);
const pinPad = (len, onDone, bioHandler) => (
  <PinPad
    len={len}
    padVal={padVal}
    padErr={padErr}
    lockRemain={lockRemain}
    padShake={padShake}
    padBusy={padBusy}
    onDigit={(digit) => padPress(digit, len, onDone)}
    onDelete={() => setPadVal((value) => value.slice(0, -1))}
    onBiometric={bioHandler ? () => bioRun(bioHandler) : null}
  />
);
const LoginScreen = (<div className="absolute inset-0 z-[100] flex flex-col items-center justify-center gap-4 p-6" style={{ background: C.bg }}><p className="text-3xl" aria-hidden>{"\ud83d\udd12"}</p><p className="text-xl font-bold">ZenSchedule is locked</p><p className="text-xs text-center" style={{ color: C.t2 }}>{bioOn ? "Use biometrics, or enter your PIN" : "Enter your PIN"}</p>{pinPad(secLen, loginDone, bioOn ? () => setLocked(false) : null)}</div>);
const unlockPanel = (which) => (<div className="space-y-4 text-center py-6"><p className="text-3xl" aria-hidden>{"\ud83d\udd12"}</p><p className="text-sm font-semibold">{which === "settings" ? "Settings are protected" : "Reports are protected"}</p><p className="text-xs" style={{ color: C.t2 }}>{bioOn ? "Use biometrics or enter your PIN." : "Enter your PIN to continue."}</p>{pinPad(secLen, async (code) => { if (await verifyPin(code)) { resetPad(); if (which === "settings") setSettingsUnlocked(true); else setReportsUnlocked(true); } else failPad(); }, bioOn ? () => (which === "settings" ? setSettingsUnlocked(true) : setReportsUnlocked(true)) : null)}</div>);
const monthTasks = tasks.filter((t) => (t.date || "").startsWith(monthKey));
const monthCounts = taskStatusCounts(monthTasks, done, skipped, { today: todayNow, nowMin });
const monthDone = monthCounts.done;
const monthSkipped = monthCounts.skipped;
const monthOverdue = monthCounts.overdue;
const doneRate = monthCounts.done + monthCounts.denominator ? Math.round((monthCounts.done / (monthCounts.done + monthCounts.denominator)) * 100) : 0;
const bestStreak = Math.max(0, ...habits.map((h) => streakOf(h.log, todayNow)));
const dashItems = tasks.filter((t) => t.date === todayNow && !done[t.id] && !skipped[t.id] && t.t != null).sort(byPriority).slice(0, 5);
const wst = whStats(tasks.filter((t) => t.date === todayNow && t.cat === "Official"), effWH);
const repCats = ["All", ...new Set(tasks.map((t) => t.cat))], repRows = tasks.filter((t) => (repF.p === "all" || (t.date || "").startsWith(monthKey)) && (repF.c === "All" || t.cat === repF.c)).sort((a, b) => (b.date || "").localeCompare(a.date || "") || a.t - b.t).slice(0, 60);
const ReportsView = <ReportsViewComponent data={{ C, PRI_COL, adh, baseCur, done, fmt, fm, isoToFmt, monthCounts, monthKey, net, nowMin, repCats, repF, repRows, skipped, taskStatus, todayNow, totExp, totInc }} actions={{ setRepF, openHistory: () => setHistO(true), openVitals: () => setVitO(true), shareToday, exportCsv, exportPdf }} lockedContent={!hasReportAccess ? unlockPanel("reports") : null} />;
const SettingsView = (
  <SettingsViewComponent
    data={{ C, CURS, DEFAULT_WH, REM_DEF, REM_OPTS, autoRead, baseCur, bioAvail, bioOn, effSpan, effWH, fmt, hm, isOverridden, lockRemain, notifOn, padBusy, padErr, padShake, padVal, pin, remDef, repLock, restE, restS, secLen, setLock, setup, smallText, triggerStatus, workHrs }}
    actions={{ backupJson, chooseMode, clearAll, enableNotif, p2, padPress, removePin, resetPad, restoreJson, setAutoRead, setBaseCur, setEmgO, setIsOverridden, setMCur, setNotifO, setPadVal, setRemDef, setRepLock, setRestE, setRestS, setSetLock, setSetup, setSmallText, setWorkHrs, setWhPart, setupDone }}
    lockedContent={!hasSettingsAccess ? unlockPanel("settings") : null}
  />
);
const Agenda = (
  <AgendaView
    data={{ C, agendaDates, backlog, dDone, dOverdue, dPct, dSkipped, dTot, done, extras, finAllPend, finTotal, fmt, isoToFmt, openB, priBadge, selDate, shown, todayNow, vBacklog, drawer }}
    actions={{ addDays, openDeleteChoice, openEd, schedule, carryTaskToToday, skipTask, setDrawer, setOpenB, toggleDone, setSortPri, sortPri, ChevronDown, ChevronUp, Check, fm }}
  />
);

const Cli = (
  <CliView
    data={{ C, CODES, CODE_NAMES, cli, cliErrs, preview }}
    actions={{ cliRef, fillCli, runCli, setCli }}
  />
);

const Health = (
  <HealthView
    data={{ C, DAYS, anchors, consultState, doses, freq, mealCards, medications, medicationRefillNeeded, off, selDate, taken, todayDoses, todayNow, fmt }}
    actions={{ Bell, Droplet, Minus, Plus, deleteMedication, openMedForm, setCForm, setConsult, setFreq, setOff, setShift, setTaken }}
  />
);

const areaControls = (
  <AreaControls
    data={{ C, areaTiles, compact, q, selArea, sortBy }}
    actions={{ Eye, LayoutGrid, List, Search, setArea, setCompact, setQ, setSecs, setSortBy }}
  />
);
const Areas = (
  <AreasView
    data={{ C, CREDIT_LIMIT, areaList, areaTiles, baseCur, bPct, budget, budEdit, cPct, compact, cpAmt, credUsed, done, fRows, fm, isLocked, net, nowMin, off, priBadge, q, selArea, skipped, todayNow, totExp, totInc, txf, fmt }}
    actions={{ CalendarClock, Check, Pencil, addTx, carryTaskToToday, completeTask, openDeleteChoice, openEd, payCredit, setArea, setBudget, setBudEdit, setCompact, setCpAmt, setLedger, setRcView, setSecs, setTxf, skipTask, toggleDone }}
  />
);

return (
<div className={plat + (REAL ? "" : " min-h-screen flex flex-col items-center justify-center gap-3 p-4")} style={{ background: C.deep, color: C.t1, fontFamily: FONTS }}>
<style>{PCSS}</style>
{!REAL && <div className="flex rounded-full p-1 text-xs font-semibold" style={{ background: C.card }}>{[["ios", "iOS"], ["android", "Android"]].map(([p, l]) => <button key={p} onClick={() => setPlat(p)} className="rounded-full px-4 py-1.5" style={{ background: plat === p ? C.blue : "transparent", color: plat === p ? "#fff" : C.t2 }}>{l}</button>)}</div>}
<div
  className="zs relative overflow-hidden flex flex-col"
  style={rootStyle}
  onFocusCapture={(event) => {
    if (event.target.matches("input, textarea")) setFabHidden(true);
  }}
  onBlurCapture={(event) => {
    if (!event.relatedTarget?.matches?.("input, textarea")) setFabHidden(false);
  }}
>
{needRefresh && <div className="absolute top-2 left-1/2 -translate-x-1/2 z-[80] flex items-center rounded-full" style={{ background: C.blue, color: "#fff" }}><button onClick={update} className="rounded-full px-4 py-2 text-xs font-semibold">Update available, tap to reload</button><button onClick={dismiss} aria-label="Dismiss update banner" className="rounded-full px-3 py-2 text-sm font-semibold">{"\u00d7"}</button></div>}
<div className="shrink-0" style={topBar}>
{frame ? <StatusBar plat={plat} time={hh} /> : <div style={{ height: "var(--sb)" }} />}
<header className="flex items-center justify-between gap-2 px-4" style={{ height: "var(--hh)" }}>
<div className="flex items-center gap-2 min-w-0">
<IconButton icon={Menu} label="Open navigation menu" onClick={() => setNavO(true)} />
<h1 className="min-w-0 truncate" style={{ fontSize: "var(--fs-xl)", fontWeight: 700 }}>ZenSchedule</h1>
</div>
<div className="flex items-center gap-1 shrink-0">
<IconButton icon={theme === "light" ? Sun : Moon} label={"Theme: " + theme + ". Tap to change (Dark, Light, OLED Black)"} onClick={() => setTheme(theme === "dark" ? "light" : theme === "light" ? "oled" : "dark")} />
<span className="relative inline-flex">
<IconButton icon={Cloud} label={connected ? "Google Drive backup connected" : "Google Drive backup"} onClick={() => setDOpen(true)} />
{connected && <span aria-hidden="true" className="absolute top-1 right-1 w-2 h-2 rounded-full border-2" style={{ background: C.em, borderColor: C.bg }} />}
</span>
<IconButton icon={Camera} label="Scan document" onClick={() => setScan({ stage: "pick", mode: "auto" })} />
</div>
</header>
{(tab === "agenda" || tab === "health") && <div className="px-4">{dateBar}</div>}
{tab === "agenda" && <div className="px-4">{agendaChips}</div>}
{tab === "areas" && <div className="px-4 pt-1">{areaControls}</div>}
</div>
<main className="flex-1 min-h-0 overflow-y-auto px-4 pt-3" style={{ paddingBottom: "calc(88px + env(safe-area-inset-bottom))" }}>
{alarm && (
  <div
    className="zs-alarm-banner flex flex-col gap-2"
    style={{
      position: "sticky",
      top: 0,
      zIndex: 30,
      margin: "8px 12px",
      padding: "var(--space-3)",
      border: "1px solid var(--red)",
      borderRadius: "var(--radius-lg)",
      background: "color-mix(in srgb, var(--red) 12%, var(--card))",
    }}
  >
    <div className="flex min-w-0 items-center gap-2">
      <Bell size={20} strokeWidth={1.75} color="var(--red)" aria-hidden="true" />
      <span className="truncate" style={{ color: "var(--red)", fontSize: "var(--fs-xs)", fontWeight: 600 }}>
        {alarm.kind.toUpperCase()} {"\u00b7"} {fmt(alarm.at)}
      </span>
      <span className="ml-auto shrink-0" style={{ color: "var(--red)", fontSize: "var(--fs-xs)", fontWeight: 600 }}>
        {alarmTimeText}
      </span>
    </div>
    <p
      style={{
        display: "-webkit-box",
        overflow: "hidden",
        WebkitBoxOrient: "vertical",
        WebkitLineClamp: 2,
        fontSize: "var(--fs-md)",
        fontWeight: 600,
      }}
    >
      {alarm.title}
    </p>
    <div className="flex items-center justify-end gap-1">
      <Button
        variant="primary"
        size="sm"
        icon={Clock}
        onClick={() => { setSnz((current) => ({ ...current, [alarm.key]: nowMin + 15 })); flash("Snoozed until " + fmt(nowMin + 15)); }}
      >
        Snooze 15m
      </Button>
      <IconButton icon={Volume2} label="Read aloud" onClick={() => speak(readText(alarm))} />
      <Button variant="ghost" size="sm" onClick={() => setDis((current) => ({ ...current, [alarm.key]: 1 }))}>
        Dismiss
      </Button>
    </div>
  </div>
)}
{tab === "dash" ? <DashboardView data={{ C, baseCur, dDone, dTot, dSkipped, dOverdue, net, fm, finAllPend, monthDone, monthSkipped, monthOverdue, effWH, isOverridden, wst, effSpan, hm, dashItems, fmt, priBadge }} actions={{ openHabits: () => setHgO(true), openChecklist: () => setChkO(true) }} /> : tab === "charts" ? <ChartsViewComponent data={{ C, PAL, doneRate, budget, totExp, bestStreak, monthKey, pie, expBy, catBy, habits, todayNow, goals }} /> : tab === "reports" ? ReportsView : tab === "settings" ? SettingsView : tab === "agenda" ? Agenda : tab === "cli" ? Cli : tab === "health" ? Health : Areas}
</main>
<nav className="glass absolute bottom-0 left-0 right-0 flex items-start px-2" style={navBar}>
{navs.map(([k, l, I]) => { const on = tab === k; return (
<button key={k} onClick={() => setTab(k)} className="flex-1 flex flex-col items-center gap-0.5 pt-2 font-medium" style={{ color: on ? C.blue : C.t3, fontSize: ios ? 10 : 12 }}>
<span className="flex items-center justify-center" style={ios ? {} : { width: 56, height: 28, borderRadius: 14, background: on ? "#0084FF33" : "transparent", color: on ? C.t1 : C.t3 }}><I size={ios ? 24 : 22} /></span>{l}
</button>
); })}
</nav>
{(tab === "agenda" || tab === "cli" || tab === "areas") && !anySheetOpen && !fabHidden && !areaFinanceFormOpen && !alarm && <div className="absolute right-4 z-[26]" style={{ bottom: "calc(var(--nh) + var(--sab) + 12px)" }}>
<IconButton icon={Plus} label="Quick add task" size={56} className="zs-fab" onClick={quickAdd} />
</div>}
{frame && <span className="absolute left-1/2 -translate-x-1/2 rounded-full" style={{ zIndex: 26, bottom: ios ? 8 : 6, width: ios ? 134 : 108, height: ios ? 5 : 4, background: "var(--t1)", opacity: 0.6 }} />}

{cal && (() => {
const byDate = {}; tasks.forEach((t) => { if (t.date && !off[t.cat]) (byDate[t.date] = byDate[t.date] || []).push(t); });
const isoD = (d) => cal.y + "-" + p2(cal.m + 1) + "-" + p2(d), lead = (new Date(cal.y, cal.m, 1).getDay() + 6) % 7, n = new Date(cal.y, cal.m + 1, 0).getDate(), sel = { background: C.card, color: C.t1 };
const goM = (k) => { const d = new Date(cal.y, cal.m + k, 1); setCal({ ...cal, y: d.getFullYear(), m: d.getMonth() }); };
const wkS = addDays(cal.wk, -((new Date(cal.wk + "T00:00:00").getDay() + 6) % 7)), wkDays = Array.from({ length: 7 }, (_, i) => addDays(wkS, i));
const goW = (k) => { const d = addDays(cal.wk, 7 * k); setCal({ ...cal, wk: d, y: +d.slice(0, 4), m: +d.slice(5, 7) - 1 }); };
const pick = (k) => { if (cal.pick === "form") { setMDate(k); setCal(null); } else { setCalDay(k); } };
const dayTasks = (byDate[calDay] || []).slice().sort(byPriority), view = cal.view || "month";
const title = view === "month" ? new Date(cal.y, cal.m, 1).toLocaleString("en-GB", { month: "long", year: "numeric" }) : wkDays[0].slice(5).replace("-", "/") + " \u2013 " + wkDays[6].slice(5).replace("-", "/") + " " + wkDays[6].slice(0, 4);
return (<div className="absolute inset-0 z-[65] flex flex-col" style={{ background: C.bg }} role="dialog" aria-label="Calendar">
<div className="flex items-center gap-2 px-4 pb-2" style={{ paddingTop: "calc(var(--sb) + 12px)" }}><button onClick={() => setCal(null)} aria-label="Close calendar" className="w-11 h-11 rounded-xl text-lg" style={sel}>{"\u2715"}</button><p className="flex-1 text-lg font-bold">{cal.pick === "form" ? "Pick a date" : "Calendar"}</p><Chip on={view === "month"} onClick={() => setCal({ ...cal, view: "month" })}>Month</Chip><Chip on={view === "week"} onClick={() => setCal({ ...cal, view: "week", wk: calDay })}>Week</Chip></div>
<div className="flex items-center gap-2 px-4 pb-2"><button onClick={() => (view === "month" ? goM(-1) : goW(-1))} aria-label="Previous" className="w-11 h-11 rounded-xl flex items-center justify-center" style={sel}><ChevronLeft size={20} /></button><p className="flex-1 text-center text-base font-semibold">{title}</p><button onClick={() => (view === "month" ? goM(1) : goW(1))} aria-label="Next" className="w-11 h-11 rounded-xl flex items-center justify-center" style={sel}><ChevronRight size={20} /></button><button onClick={() => { setCal({ ...cal, y: +todayNow.slice(0, 4), m: +todayNow.slice(5, 7) - 1, wk: todayNow }); pick(todayNow); }} className="rounded-xl px-3 h-11 text-sm font-semibold" style={{ background: C.card, color: C.blue }}>Today</button></div>
<div className="px-4">{view === "month" ? <div className="grid grid-cols-7 gap-1 text-center">{DAYS.map((d) => <span key={d} className="text-[11px] uppercase font-semibold" style={{ color: C.t3 }}>{d}</span>)}{Array.from({ length: lead }, (_, i) => <span key={"b" + i} />)}{Array.from({ length: n }, (_, i) => i + 1).map((d) => { const k = isoD(d), on = k === calDay; return <button key={d} onClick={() => pick(k)} aria-label={k + ((byDate[k] || []).length ? ", " + byDate[k].length + " tasks" : "")} aria-pressed={on} className="h-14 rounded-xl flex flex-col items-center justify-center gap-0.5 text-base tabular-nums font-semibold" style={{ background: on ? C.blue : C.card, color: on ? "#fff" : k === todayNow ? C.blue : C.t1, boxShadow: k === todayNow && !on ? "inset 0 0 0 1.5px " + C.blue : "none" }}>{d}{dots(k, on)}</button>; })}</div> : <div className="space-y-1.5">{wkDays.map((k) => { const on = k === calDay, l = (byDate[k] || []).slice().sort(byPriority); return <button key={k} onClick={() => pick(k)} aria-pressed={on} className="w-full rounded-xl px-3 py-2 flex items-center gap-3 text-left" style={{ background: on ? C.blue : C.card, color: on ? "#fff" : C.t1 }}><span className="w-12 shrink-0"><span className="block text-[11px] uppercase font-semibold" style={{ opacity: 0.8 }}>{DAYS[(new Date(k + "T00:00:00").getDay() + 6) % 7]}</span><span className="block text-xl font-bold tabular-nums leading-tight">{k.slice(8)}</span></span><span className="flex-1 min-w-0 text-xs truncate">{l.length ? l.slice(0, 2).map((t) => t.title).join(" \u00b7 ") + (l.length > 2 ? " +" + (l.length - 2) : "") : "No tasks"}</span>{dots(k, on)}</button>; })}</div>}</div>
{cal.pick !== "form" && <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-4 space-y-2" style={{ paddingBottom: "calc(var(--sab) + 16px)" }}><p className="text-sm font-semibold">{new Date(calDay + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })} {"\u00b7"} {dayTasks.length} task{dayTasks.length === 1 ? "" : "s"}</p>{dayTasks.length === 0 && <Empty>Nothing scheduled.</Empty>}{dayTasks.map((t) => <Card key={t.id} className="flex items-center gap-2"><span className="text-xs tabular-nums font-semibold shrink-0" style={{ color: C.blue }}>{t.t != null ? fmt(t.t) : "--:--"}</span><span className={"flex-1 min-w-0 truncate text-sm" + (done[t.id] ? " line-through" : "")}>{t.title}</span>{priBadge(t)}</Card>)}<div className="grid grid-cols-2 gap-2 pt-1"><button onClick={() => { setSelDate(calDay); setTab("agenda"); setCal(null); }} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>Open in Agenda</button><button onClick={() => { const nw = new Date(); setMDate(calDay); setMHH(p2(nw.getHours())); setMMM(p2(nw.getMinutes())); setMSched(true); setMAlreadyDid(false); setMMode("form"); setMTried(false); setManual(true); setCal(null); }} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.blue, color: "#fff" }}>+ Add task here</button></div></div>}
</div>);
})()}
{secs && (
<Sheet title="Show / hide sections" onClose={() => setSecs(false)}>
<p className="text-xs" style={{ color: C.t2 }}>Untick a section to hide its tasks, cards and medication schedule everywhere. Tick it again to bring them back.</p>
{secCats.map(([c, n]) => (
<button key={c} onClick={() => setOff({ ...off, [c]: !off[c] })} className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5" style={{ background: C.card }}>
<span className="w-5 h-5 rounded-md border flex items-center justify-center" style={{ borderColor: off[c] ? C.t3 : C.blue, background: off[c] ? "transparent" : C.blue }}>{!off[c] && <Check size={14} color="#fff" />}</span>
<span className="flex-1 text-left text-sm" style={{ color: off[c] ? C.t3 : C.t1 }}>{c}</span>
<span className="text-xs" style={{ color: C.t2 }}>{n}</span>
</button>
))}
</Sheet>
)}
<EditTaskSheet data={{ C, CATS, ed, edErrs, fmt, LIM, theme, todayNow }} actions={{ openDeleteChoice, saveEdit, setEd }} />
<DeleteSeriesSheet item={deleteChoice} onClose={() => setDeleteChoice(null)} onDelete={deleteTaskItems} />
<ScanSheet scan={scan} colors={C} codes={CODES} codeNames={CODE_NAMES} onFile={onFile} onRetry={setScan} onSave={saveScan} onClose={() => setScan(null)} />
{consult && (
<Sheet title={`${consult.name}: doctor consultation`} onClose={() => setConsult(null)}>
<p className="text-sm" style={{ color: C.t2 }}>Is a follow-up appointment needed?</p>
<div className="flex gap-2">{[["Yes", true], ["No", false]].map(([l, v]) => <button key={l} onClick={() => setCForm({ ...cForm, follow: v })} className="flex-1 rounded-xl py-2.5 text-sm font-semibold" style={{ background: cForm.follow === v ? C.blue : C.card }}>{l}</button>)}</div>
{consult.fasting && <textarea value={cForm.note} onChange={(e) => setCForm({ ...cForm, note: e.target.value })} rows={3} placeholder="Fasting lab note (optional)" className="w-full rounded-xl p-3 text-sm outline-none" style={{ background: C.card, color: C.t1 }} />}
<button disabled={cForm.follow === null} onClick={() => { setConsultState((s) => ({ ...s, [consult.id]: cForm })); setConsult(null); }} className="w-full rounded-xl py-3 text-sm font-semibold disabled:opacity-40" style={{ background: C.blue }}>Save consultation</button>
</Sheet>
)}
{manual && (
<Sheet
  title="New task"
  onClose={() => setManual(false)}
  footer={
    <Button
      className="w-full"
      disabled={mMode === "cmd" ? !cli.trim() : mBlocked}
      onClick={() => {
        if (mMode === "cmd") {
          if (runCli()) setManual(false);
        } else {
          confirmManual();
        }
      }}
    >
      {mMode === "cmd" ? "Add" : mSched ? "Schedule at " + mHH + ":" + mMM : "Save to backlog"}
    </Button>
  }
>
<SegmentedControl
  options={[{ value: "form", label: "Form" }, { value: "cmd", label: "Quick command" }]}
  value={mMode}
  onChange={setMMode}
/>
{mMode === "cmd" && <>
<input ref={cliRef2} autoFocus value={cli} onChange={(e) => setCli(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && runCli()) setManual(false); }} placeholder="=PT Call bank, 2026-10-01 10:00, High Priority" className="w-full rounded-xl px-3 py-2.5 text-sm outline-none font-mono" style={{ background: C.deep, color: C.em }} />
<div className="flex flex-wrap gap-1.5">{Object.keys(CODES).map((k) => <button key={k} onClick={() => fillCli(k, cliRef2)} className="rounded-lg px-2.5 py-1.5 text-xs font-mono font-semibold" style={{ background: C.card, color: C.blue }}>={k}</button>)}</div>
{preview ? (
<Card className="space-y-1 text-xs">
<div className="flex justify-between"><span style={{ color: C.t2 }}>ID</span><span className="font-mono font-semibold" style={{ color: C.blue }}>{preview.id}</span></div>
<div className="flex justify-between"><span style={{ color: C.t2 }}>Category</span><span>{preview.cat}</span></div>
<div className="flex justify-between gap-4"><span style={{ color: C.t2 }}>Title</span><span className="text-right">{preview.title || "\u2014"}</span></div>
{(preview.date || preview.time || preview.pr) && <div className="flex gap-2 flex-wrap pt-1">{(preview.date || preview.time) && <span className="px-2 py-0.5 rounded-full" style={{ background: "#0084FF22", color: C.blue }}>{[preview.date, preview.time].filter(Boolean).join(" ")}</span>}{preview.pr && <span className="px-2 py-0.5 rounded-full" style={{ background: "#F59E0B22", color: C.am }}>{preview.pr} priority</span>}
{preview.dur > 0 && <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: "#10B98122", color: C.em }}>{preview.dur} min</span>}{preview.notes && <span className="text-[11px] px-2 py-1 rounded-full" style={{ background: C.line, color: C.t2 }}>{"\ud83d\udcdd"} {preview.notes}</span>}</div>}
</Card>
) : <p className="text-xs" style={{ color: C.t3 }}>Start with a shortcode like =PT, or type plain text to save it to the backlog.</p>}
{preview && toMin(preview.time) != null && isPastSchedule(preview.date || selDate, toMin(preview.time)) && <p className="text-xs rounded-lg px-3 py-2" style={{ background: "#F59E0B22", color: C.am }}>{"\u26a0"} This reminder is in the past. It will still be saved.</p>}
{Object.values(cliErrs).map((e) => <Err key={e} m={e} />)}
</>}
{mMode === "form" && <>
<div className="flex gap-2 overflow-x-auto pb-1">
  {TASK_CATEGORIES.map(({ code, label, icon: Icon }) => (
    <Chip key={code} size="sm" on={mCode === code} onClick={() => setMCode(code)}>
      <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
      <span>{label}</span>
      <span className="font-mono" style={{ fontSize: "var(--fs-xs)", opacity: 0.8 }}>{code}</span>
    </Chip>
  ))}
</div>
<div className="flex items-center justify-between">
  <span className="text-sm font-semibold">Task title</span>
  <IconButton
    icon={Info}
    label="Toggle shortcut help"
    aria-expanded={shortcutsHelpOpen}
    onClick={() => setShortcutsHelpOpen((open) => !open)}
    size={32}
  />
</div>
{shortcutsHelpOpen && (
  <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>
    Shortcuts: m1, m2, gym, run, meds, vit, bill, groc, clean, water, lunch, call {"\u2014"} type one, then press space.
  </p>
)}
<div className="flex gap-2 overflow-x-auto pb-1">
  {QUICK.map(([label, code]) => (
    <Chip key={label} on={mTitle === label} onClick={() => { setMTitle(label); setMCode(code); }}>{label}</Chip>
  ))}
</div>
<div
  className="space-y-2"
  onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setMTitleFocused(false);
  }}
>
  <div className="relative">
    <input
      maxLength={LIM.title}
      value={mTitle}
      onFocus={() => setMTitleFocused(true)}
      onChange={(event) => {
        const value = event.target.value, shortcut = expandShortcut(value);
        if (shortcut) applyTemplate(shortcut);
        else setMTitle(value);
      }}
      placeholder="Task title or shortcut (e.g. gym)"
      aria-label="Task title"
      className="w-full rounded-xl px-3 pr-14 pb-5 pt-2.5 text-sm outline-none"
      style={{ height: 72, background: C.card, color: C.t1 }}
    />
    <IconButton
      icon={Mic}
      label={listen ? "Stop voice input" : "Start voice input"}
      onClick={startVoice}
      className={`absolute right-1 top-1${listen ? " zs-ring" : ""}`}
      style={{ color: listen ? "var(--red)" : "var(--t1)" }}
      size={40}
    />
    <span
      className="absolute bottom-1 right-3"
      style={{ color: "var(--t3)", fontSize: "var(--fs-xs)" }}
    >
      {mTitle.length}/{LIM.title}
    </span>
  </div>
  {mTitleFocused && (() => {
    const query = mTitle.trim().toLowerCase();
    const shortcut = SHORTCUTS[query];
    const suggestions = recentTitles
      .filter((title) => !query || (title.toLowerCase().includes(query) && title.toLowerCase() !== query))
      .slice(0, shortcut ? 2 : 3);
    return (shortcut || suggestions.length > 0) && (
      <div>
        {shortcut && (
          <ListRow
            icon={Zap}
            title={`${query} \u2192 ${shortcut.title}`}
            onClick={() => applyTemplate(shortcut)}
          />
        )}
        {suggestions.map((title) => (
          <ListRow
            key={title}
            icon={History}
            title={title}
            onClick={() => pickRecent(title)}
          />
        ))}
      </div>
    );
  })()}
</div>
<Err m={mErrs.title} />
<SegmentedControl
  options={[
    { value: "schedule", label: "Schedule" },
    { value: "backlog", label: "Backlog" },
    { value: "quantity", label: "Quantity" },
  ]}
  value={mKeys ? "quantity" : mSched ? "schedule" : "backlog"}
  onChange={(value) => {
    if (value === "quantity") {
      setMKeys(true);
      return;
    }
    setMKeys(false);
    if (value === "schedule") setMSched(true);
    else {
      setMSched(false);
      setMAlreadyDid(false);
    }
  }}
/>
{mSched && (
  <Toggle
    checked={mAlreadyDid}
    label="Log something I already did"
    onChange={(next) => {
      setMAlreadyDid(next);
      if (next) {
        setMRepM(false);
        setMRep("once");
      }
    }}
  />
)}
<Accordion title="Notes & reminder">
  <div className="space-y-2">
    <div className="relative">
      <input
        maxLength={LIM.notes}
        value={mNotes}
        onChange={(event) => setMNotes(event.target.value)}
        placeholder="Notes (optional)"
        aria-label="Notes"
        className="w-full rounded-xl px-3 pb-5 pt-2.5 text-sm outline-none"
        style={{ height: 68, background: C.card, color: C.t1 }}
      />
      <span className="absolute bottom-1 right-3" style={{ color: "var(--t3)", fontSize: "var(--fs-xs)" }}>
        {mNotes.length}/{LIM.notes}
      </span>
    </div>
    <ListRow
      icon={Bell}
      title="Remind me"
      right={
        <select
          aria-label="Reminder timing"
          value={mRem}
          onChange={(event) => setMRem(event.target.value)}
          className="max-w-[10rem] rounded-lg border px-2 text-xs outline-none"
          style={{ height: 36, minHeight: 36, borderColor: "var(--line)", borderRadius: 10, background: "var(--card)", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
        >
          <option value="default">Default ({remLabel(remDef[grpOf(CODES[mCode])])} before)</option>
          <option value="15">15m before</option>
          <option value="60">1 hour before</option>
          <option value="2880">2 days before</option>
          <option value="custom">Custom...</option>
        </select>
      }
    />
    {mRem === "custom" && (
      <input
        type="number"
        min="1"
        inputMode="numeric"
        value={mRemC}
        onChange={(event) => setMRemC(event.target.value)}
        placeholder="Minutes before (e.g. 90)"
        className="w-full rounded-xl px-3 py-2.5 text-sm outline-none"
        style={{ background: C.card, color: C.t1 }}
      />
    )}
  </div>
</Accordion>
<Err m={mErrs.notes} />
<div className={"grid items-center gap-2 " + (mSched ? "grid-cols-2" : "grid-cols-1")}>
  <div className="relative flex h-11 min-w-0 items-center">
    <input
      inputMode="numeric"
      maxLength={10}
      value={mDateS}
      placeholder="DD/MM/YYYY"
      aria-label="Date"
      onBlur={completeDate}
      onChange={(event) => {
        const value = maskDate(event.target.value, dfmt);
        setMDateS(value);
        const iso = parseDateS(value, dfmt);
        if (iso) setMDate(iso);
      }}
      className="w-full rounded-xl px-2.5 pr-12 text-sm outline-none tabular-nums"
      style={{
        height: 36,
        minHeight: 36,
        border: "1px solid var(--line)",
        borderRadius: 10,
        background: "var(--card)",
        color: "var(--t1)",
        fontSize: "var(--fs-sm)",
        boxShadow: dfErr ? "inset 0 0 0 1.5px " + C.red : "none",
      }}
    />
    <IconButton
      icon={CalendarDays}
      label="Pick date from calendar"
      title="Pick date from calendar"
      className="absolute right-0 top-1/2 -translate-y-1/2"
      style={{ color: "var(--blue)" }}
      size={36}
      onClick={() => {
        setCal({ y: +mDate.slice(0, 4), m: +mDate.slice(5, 7) - 1, view: "month", pick: "form", wk: mDate });
        setCalDay(mDate);
      }}
    />
  </div>
  {mSched && (
    <div className="flex h-11 min-w-0 items-center">
      <div
        className="flex h-9 min-w-0 w-full items-center rounded-xl border"
        style={{ borderColor: "var(--line)", borderRadius: 10, background: "var(--card)" }}
      >
        <select
          aria-label="Hour"
          value={mHH}
          onChange={(event) => setMHH(event.target.value)}
          className="min-w-0 flex-1 rounded-lg px-1 text-center outline-none"
          style={{ height: 36, minHeight: 36, borderRadius: 10, background: "transparent", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
        >
          {Array.from({ length: 24 }, (_, index) => p2(index)).map((value) => <option key={value}>{value}</option>)}
        </select>
        <span style={{ color: "var(--t2)", fontSize: "var(--fs-sm)" }}>:</span>
        <select
          aria-label="Minute"
          value={mMM}
          onChange={(event) => setMMM(event.target.value)}
          className="min-w-0 flex-1 rounded-lg px-1 text-center outline-none"
          style={{ height: 36, minHeight: 36, borderRadius: 10, background: "transparent", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
        >
          {minOpts(mMM).map((value) => <option key={value}>{value}</option>)}
        </select>
      </div>
    </div>
  )}
</div>
<Err m={mErrs.date} /><Err m={mErrs.time} /><Err m={dfErr} />
{mPastWarning && <p className="text-xs rounded-lg px-3 py-2" style={{ background: "#F59E0B22", color: C.am }}>{"\u26a0"} This reminder is in the past. It will still be saved.</p>}
{mSched && badge && <p className="text-xs text-right font-semibold" style={{ color: C.em }}>{"\u2713"} Auto-saved</p>}
{hasDuration && (
  <div className="space-y-2">
    <div className="flex min-w-0 items-center gap-2">
      <div className="min-w-0 flex-1">
        <SegmentedControl
          height={36}
          options={[
            { value: "15", label: "15m" },
            { value: "30", label: "30m" },
            { value: "60", label: "1h" },
            { value: "custom", label: "Custom" },
          ]}
          value={selectedDuration}
          onChange={(value) => {
            if (value === "custom") {
              const currentDuration = mEndS ? durEff : +mDur || defDur;
              setMEndS("");
              setDurCustom(true);
              setMDur(String(currentDuration));
            } else {
              setDurCustom(false);
              setMEndS("");
              setMDur(value);
            }
          }}
        />
      </div>
      {hasEnd && (
        <Badge tone="neutral" title={endSummary} aria-label={endSummary}>
          Ends {fmt(endEff)}
        </Badge>
      )}
    </div>
    {selectedDuration === "custom" && (
      <input
        type="number"
        min="5"
        max="600"
        inputMode="numeric"
        value={mEndS ? String(durEff) : mDur}
        onChange={(event) => {
          setMEndS("");
          setDurCustom(true);
          setMDur(event.target.value);
        }}
        placeholder="Custom minutes"
        aria-label="Custom duration in minutes"
        className="w-full rounded-xl px-3 text-sm outline-none"
        style={{ height: 36, minHeight: 36, borderRadius: 10, background: "var(--card)", color: "var(--t1)", fontSize: "var(--fs-sm)" }}
      />
    )}
    {endErr && (
      <div className="text-xs rounded-lg px-3 py-2" style={{ background: "#EF444422", color: C.red }}>
        {"\u26a0"} {endErr}. <button onClick={() => { setMEndS(""); setDurCustom(false); setMDur(String(defDur)); }} className="underline font-semibold">Set to {defDur} min after start</button> or change the start time above.
      </div>
    )}
  </div>
)}
<SegmentedControl
  height={36}
  options={["Low", "Medium", "High"].map((priority) => ({
    value: priority,
    label: priority,
    color: PRI_COL[priority],
  }))}
  value={mPri}
  onChange={setMPri}
/>
{mCode === "FN" && <div className="space-y-2"><div className="flex gap-2 items-center"><button onClick={() => setMHeavy(!mHeavy)} aria-pressed={mHeavy} className="rounded-xl px-3 py-2.5 text-sm font-semibold shrink-0" style={{ background: mHeavy ? C.am : C.card, color: mHeavy ? "#fff" : C.t1 }}>{mHeavy ? "Heavy \u2713" : "Light"}</button></div><Err m={durErr} />{burnout && <p className="text-xs rounded-lg px-3 py-2" style={{ background: "#F59E0B22", color: C.am }}>{"\u26a0"} Consider adding a rest day to avoid over-exertion</p>}</div>}
{mCode === "OM" && mSched && !inWH(mTime, effWH) && <p className="text-xs rounded-lg px-3 py-2" style={{ background: "#F59E0B22", color: C.am }}>{"\u26a0"} Outside your working hours ({fmt(effWH.start)}{"\u2013"}{fmt(effWH.end)}). This counts as overtime. You can still save it.</p>}
{mCode === "HM" && <div className="space-y-2">{mHomeWarn.map((m) => <p key={m} className="text-xs rounded-lg px-3 py-2" style={{ background: "#F59E0B22", color: C.am }}>{"\u26a0"} {m}</p>)}{!mAlreadyDid && choreRe.test(mTitle) && mSched && <div className="space-y-1"><p className="text-xs" style={{ color: C.t2 }}>Looks like a routine chore. Suggested: repeat {choreSug}</p><div className="flex gap-2 flex-wrap">{[["once", "Just once"], ["daily", "Daily \u00b7 7 days"], ["weekly", "Weekly \u00b7 4 weeks"]].map(([v, l]) => <Chip key={v} on={mRep === v} onClick={() => setMRep(v)}>{l}{v === choreSug ? " \u2605" : ""}</Chip>)}</div></div>}</div>}
{mCode === "FI" && <div className="space-y-2"><div className="flex gap-2"><input type="number" min="0" inputMode="decimal" value={mAmt} onChange={(e) => setMAmt(e.target.value)} placeholder="Amount" className="flex-1 min-w-0 rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} /><select value={mCur} onChange={(e) => setMCur(e.target.value)} className="rounded-xl px-2 py-2.5 text-sm outline-none" style={{ height: 36, minHeight: 36, borderRadius: 10, background: "var(--card)", color: "var(--t1)", fontSize: "var(--fs-sm)" }}>{CURS.map((c) => <option key={c}>{c}</option>)}</select></div>{mCur !== baseCur && <input type="number" min="0" inputMode="decimal" value={mRate} onChange={(e) => setMRate(e.target.value)} placeholder={"Exchange rate: 1 " + mCur + " = ? " + baseCur} className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={{ background: C.card, color: C.t1 }} />}{mCur !== baseCur && <button onClick={getRate} className="w-full rounded-xl py-2 text-sm font-semibold" style={{ background: C.card, color: C.blue }}>{"\ud83c\udf10"} Get live rate (1 {mCur} {"\u2192"} {baseCur})</button>}<Chip on={mRepM} onClick={() => setMRepM(!mRepM)}>{"\ud83d\udd01"} Repeat monthly (6 months)</Chip>
<div className="flex gap-2 items-center"><span className="text-xs" style={{ color: C.t2 }}>Payment</span>{["Pending", "Paid"].map((v) => <Chip key={v} on={mPay === v} onClick={() => setMPay(v)}>{v}</Chip>)}</div><Chip on={mCredit} onClick={() => setMCredit(!mCredit)}>{"\ud83d\udcb3"} Credit card</Chip><div className="grid grid-cols-2 gap-2"><label className="rounded-xl py-2.5 text-sm font-semibold text-center cursor-pointer" style={{ background: C.card, color: C.t1 }}>{"\ud83d\udcf7"} Take receipt photo<input type="file" accept="image/*" capture="environment" hidden onChange={pickRc} /></label><label className="rounded-xl py-2.5 text-sm font-semibold text-center cursor-pointer" style={{ background: C.card, color: C.t1 }}>{"\ud83e\uddfe"} Choose image<input type="file" accept="image/*" hidden onChange={pickRc} /></label></div>{mRc && <div className="flex items-center gap-3"><img src={mRc} alt="Receipt preview" className="h-16 rounded-lg" /><button onClick={() => setMRc("")} className="text-xs" style={{ color: C.red }}>Remove receipt</button></div>}{+mAmt > 0 && +mRate > 0 && mCur !== baseCur && <p className="text-xs" style={{ color: C.t2 }}>{"\u2248"} {baseCur} {Math.round(+mAmt * +mRate).toLocaleString()}</p>}</div>}
{mKeys && <>
<div className="rounded-xl px-3 py-2 text-right text-xl font-semibold tabular-nums" style={{ background: C.card, color: mNum ? C.t1 : C.t3 }}>{mNum || "0"}</div>
<Err m={mErrs.qty} />
<div className="grid grid-cols-3 gap-2">{["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "\u232b"].map((k) => <button key={k} onClick={() => press(k)} className="rounded-xl py-3 text-base font-semibold flex items-center justify-center" style={{ background: C.card, color: k === "C" ? C.red : C.t1 }}>{k === "\u232b" ? <Delete size={18} /> : k}</button>)}</div>
</>}
</>}
</Sheet>
)}
<DriveBackupSheet
  open={dOpen}
  connected={connected}
  status={dStatus}
  busy={dBusy}
  error={dErr}
  linked={dv.linked}
  autoSync={dv.auto !== false}
  onSync={sync}
  onToggleAuto={() => patchDv({ auto: dv.auto === false })}
  onDisconnect={driveOff}
  onClose={() => setDOpen(false)}
/>

<MedicationSheet
  open={medSheet}
  editing={!!medEdit}
  form={medForm}
  setForm={setMedForm}
  meals={MEALS}
  days={DAYS}
  onSave={saveMedication}
  onClose={() => { setMedSheet(false); setMedEdit(null); setMedForm(emptyMedForm()); }}
/>
{locked && LoginScreen}
{emgO && <EmergencySheet emergency={emg} onChange={setEmg} onClose={() => setEmgO(false)} />}
<VitalsSheet
  open={vitO}
  form={vf}
  setForm={setVf}
  vitals={vitals}
  onAdd={() => {
    if (!vf.val.trim()) { flash("Enter a value"); return; }
    setVitals((items) => [...items, { id: Date.now(), d: todayNow, type: vf.type, val: vf.val.trim() }]);
    setVf({ ...vf, val: "" });
  }}
  onDelete={(id) => setVitals((items) => items.filter((item) => item.id !== id))}
  onClose={() => setVitO(false)}
/>
{snack && <div key={snack.k} className="absolute left-4 right-4 z-[60] rounded-xl overflow-hidden" style={{ background: "#1F2937", color: "#fff", bottom: "calc(var(--nh) + var(--sab) + " + (undo ? 68 : 12) + "px)" }}><div className="flex items-center gap-3 px-3 py-2.5"><span className="flex-1 min-w-0 truncate text-sm">{snack.text}</span><span className="text-xs tabular-nums opacity-70" aria-hidden>{snackSec}s</span><button onClick={() => { snack.fn(); setSnack(null); }} className="text-sm font-bold px-2 py-1" style={{ color: "#7CC0FF" }}>UNDO</button></div><div className="h-1" style={{ background: "#7CC0FF", animation: "zsShrink 5s linear forwards" }} /></div>}
<HistorySheet open={histO} tasks={extras} done={done} notifications={notifLog} today={todayNow} formatTime={fmt} formatDate={isoToFmt} filter={histF} setFilter={setHistF} onDelete={delHist} onClose={() => setHistO(false)} />
<ChecklistSheet
  open={chkO}
  checks={checks}
  list={chkList}
  setList={setChkList}
  input={chkIn}
  setInput={setChkIn}
  onAdd={addCheck}
  onToggle={toggleCheck}
  onDelete={delCheck}
  onClearCompleted={(items) => {
    setChecks((current) => current.filter((check) => !items.some((item) => item.id === check.id)));
    startSnack("Cleared " + items.length + " completed", () => setChecks((current) => [...current, ...items]));
  }}
  onClose={() => setChkO(false)}
/>
<MissedRemindersSheet
  open={missedOpen}
  reminders={missedList}
  formatDate={isoToFmt}
  formatTime={fmt}
  onClose={() => {
    setMissedOpen(false);
    try { localStorage.removeItem(MISSED_PENDING_KEY); }
    catch (error) { flash("Missed reminders could not be dismissed: " + (error.message || "storage unavailable")); }
  }}
/>
{notifO && <NotificationsSheet
  data={{
    cmdIn, cmdLog, date: nfDate, dateValid: !!parseDateS(nfDate, "DMY"), formatDate: isoToFmt,
    formatTime: fmt, notifications: sortedN, permission: perm, testResult: testRes,
    time: nfTime, timeValid: parseTimeS(nfTime) != null, title: nfTitle, tried: nfTried,
  }}
  actions={{
    close: () => setNotifO(false),
    deleteNotification: (id) => setNotifs((items) => items.filter((item) => item.id !== id)),
    onTitleChange: setNfTitle,
    onDateChange: (value) => setNfDate(maskDate(value, "DMY")),
    onTimeChange: (value) => setNfTime(maskTime(value)),
    onRunCommand: runCmd,
    onCommandChange: setCmdIn,
    onRequestPermission: () => { enableNotif(); setTimeout(() => setPerm(Notification.permission), 1500); },
    onSaveNotification: () => {
      setNfTried(true);
      const error = saveNotif(nfTitle, parseDateS(nfDate, "DMY"), parseTimeS(nfTime));
      if (error) { flash(error); return; }
      setNfTitle(""); setNfDate(""); setNfTime(""); setNfTried(false);
      flash("Notification scheduled \u2713");
    },
    onTestNotification: testNotif,
  }}
/>}
<TaskPrioritySheet item={[...extras, ...backlog].find((item) => item.id === priSheet)} theme={theme} priorityColors={PRI_COL} priorityBackgrounds={PRI_BG} onSelect={setPri} onClose={() => setPriSheet(null)} />
{navO && (
  <div className="absolute inset-0 z-[70] flex" role="dialog" aria-modal="true" aria-label="Navigation menu">
    <nav
      className="zs-drawer-panel glass flex h-full shrink-0 flex-col overflow-hidden"
      aria-label="Main navigation"
      style={{ width: "min(82%, 300px)", background: "var(--glass)", boxShadow: "4px 0 24px rgba(0,0,0,.4)", padding: 12 }}
    >
      <p style={{ margin: "4px 12px 0", fontSize: "var(--fs-xl)", fontWeight: 700 }}>ZenSchedule</p>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {[
          ["OVERVIEW", [["dash", "Dashboard", LayoutDashboard]]],
          ["PLAN", [["agenda", "Agenda", CalendarClock], ["health", "Health", HeartPulse], ["areas", "Areas", LayoutGrid], ["cli", "Command", Terminal]]],
          ["INSIGHTS", [["charts", "Charts", BarChart3], ["reports", "Reports", FileText]]],
          ["SYSTEM", [["settings", "Settings", Settings]]],
        ].map(([group, items]) => (
          <div key={group}>
            <p style={{ margin: "16px 12px 4px", color: "var(--t2)", fontSize: "var(--fs-xs)", letterSpacing: ".08em", fontWeight: 600 }}>
              {group}
            </p>
            {items.map(([key, label, Icon]) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => { setTab(key); setNavO(false); }}
                  aria-current={active ? "page" : undefined}
                  className="relative flex w-full items-center gap-3 text-left"
                  style={{
                    height: 48,
                    minHeight: 48,
                    padding: "0 12px",
                    border: 0,
                    borderRadius: 12,
                    background: active ? "color-mix(in srgb, var(--blue) 14%, var(--card))" : "transparent",
                    color: active ? "var(--blue)" : "var(--t1)",
                    fontSize: "var(--fs-md)",
                    fontWeight: 500,
                  }}
                >
                  {active && <span aria-hidden="true" style={{ position: "absolute", left: 0, top: 8, bottom: 8, width: 3, borderRadius: "0 3px 3px 0", background: "var(--blue)" }} />}
                  <span aria-hidden="true" className="inline-flex shrink-0 items-center justify-center" style={{ width: 24, height: 24 }}>
                    <Icon size={20} strokeWidth={1.75} style={{ width: 20, height: 20, minWidth: 20, minHeight: 20 }} />
                  </span>
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <p style={{ margin: "12px", color: "var(--t3)", fontSize: "var(--fs-xs)" }}>Version 1.0.0</p>
    </nav>
    <button
      type="button"
      className="zs-drawer-backdrop flex-1"
      aria-label="Close menu"
      onClick={() => setNavO(false)}
      style={{ background: "rgba(0,0,0,.5)" }}
    />
  </div>
)}
{rcView && <Sheet title="Receipt" onClose={() => setRcView("")}><img src={rcView} alt="Receipt" className="w-full rounded-xl" /></Sheet>}
{hgO && <HabitsGoalsSheet
  data={{ baseCur, gAdd, gForm, habits, hName, goals, today: todayNow, formatAmount: fm, surplus }}
  actions={{
    addGoal, addHabit, allocateGoal: allocGoal, close: () => setHgO(false),
    removeGoal: (goal) => { setSurplus((value) => value + goal.saved); setGoals((items) => items.filter((item) => item.id !== goal.id)); },
    setGAdd, setGForm, setHabits, setHName, setSurplus, toggleHabit,
  }}
/>}
{micHelp && <MicrophoneHelpSheet onClose={() => setMicHelp(false)} onRetry={() => { setMicHelp(false); startVoice(); }} />}
{vp && <VoiceTaskConfirmSheet task={vp} codeNames={CODE_NAMES} fallbackDate={mDate} baseCurrency={baseCur} exchangeRate={mRate} setExchangeRate={setMRate} formatTime={fmt} onClose={() => setVp(null)} onEdit={() => setVp(null)} onSave={() => { setVp(null); confirmManual(); }} />}
{toast && (toast.endsWith(" · Google Drive") ? (
<div role="status" className="zs-alarm-banner absolute left-3 right-3 z-[60] rounded-xl px-3 py-2.5 text-sm" style={{ top: "calc(var(--sb) + 12px)", background: "var(--em)", color: "#fff" }}>
<span className="flex items-center justify-center gap-2"><CheckCircle2 aria-hidden="true" size={20} strokeWidth={1.75} />{toast}</span>
</div>
) : <div className="absolute left-4 right-4 z-40 rounded-xl px-3 py-2 text-sm text-center" style={{ background: C.em, color: "#fff", bottom: "calc(var(--nh) + var(--sab) + " + (undo ? 68 : 12) + "px)" }}>{toast}</div>)}
{undo && <div key={undo.k} className="absolute left-4 right-4 z-40 rounded-xl overflow-hidden" style={{ background: "#1F2937", color: "#fff", bottom: "calc(var(--nh) + var(--sab) + 12px)" }}><div className="flex items-center gap-3 px-3 py-2.5"><span className="flex-1 min-w-0 truncate text-sm">{"\u201c"}{undo.title}{"\u201d"} completed</span><button onClick={undoDone} className="text-sm font-bold px-2 py-1" style={{ color: "#7CC0FF" }}>UNDO</button></div><div className="h-1" style={{ background: "#7CC0FF", animation: "zsShrink 5s linear forwards" }} /></div>}
</div>
</div>
);
}


export default App;
