import React, { useState, useMemo, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { createUuid, deleteRow, initDb, insertRow, query, updateRow } from "./lib/db";
import {
  applyDoseCompletionAction,
  applyTaskCompletionAction,
  completionActionForTimeout,
  readCompletionPolicy,
  scheduleCompletionTimeout,
  writeCompletionPolicy,
} from "./lib/completionPolicy";
import { Agenda as AgendaView } from "./views/Agenda";
import { AreaControls, Areas as AreasView } from "./views/Areas";
import { CalendarView } from "./views/CalendarView";
import { MeView } from "./views/MeView";
import { MedsHub } from "./views/MedsHub";
import { ShoppingView } from "./views/ShoppingView";
import { SettingsView as SettingsViewComponent } from "./views/SettingsView";
import { Today } from "./views/Today";
import { WalletView } from "./views/WalletView";
import { fmt, maskDate, maskTime, p2, parseTimeS, say12 } from "./lib/time";
import { addDays, addMon, isoDateToEpoch, isoOf, parseDateS, streakOf } from "./lib/dates";
import { parse, parseNotifArgs } from "./lib/parse";
import { applyFontSize } from "./lib/smallTextMode";
import {
  getSectionVisibility,
  hideAllSections as hideAllSectionCategories,
  showAllSections as showAllSectionCategories,
  toggleSection,
} from "./lib/sectionVisibility";
import { moveTombstonedBetween } from "./lib/tombstones";
import { createDeviceScopedId } from "./lib/deviceIds";
import { useTombstoned } from "./hooks/useTombstoned";
import { byPriority } from "./lib/priority";
import { baseAmt } from "./lib/finance";
import { LAST_ACTIVE_KEY, LS_KEY, MISSED_PENDING_KEY, STORAGE_SCHEMA_VERSION, lsGet, migrate } from "./lib/storage";
import { createVaultStorage, VAULT_MIGRATION_BACKUP_KEY } from "./lib/vaultStorage";
import { isValidShoppingQty, ledgerTotals, parseShoppingInput } from "./lib/shopping";
import { calculateWalletState, walletEntryIsPaid } from "./lib/wallet";
import { cascadeMealRoutineUpdate, migrateMedications } from "./lib/medications";
import { removeTaskTargets, taskSeriesTargets } from "./lib/taskDelete";
import { taskStatus, taskStatusCounts } from "./lib/taskStatus";
import { findFirstAvailableSlot, getFreeSlots } from "./lib/autoFit";
import {
  missedRemindersBetween,
  scheduledMedicationReminderCandidates,
  scheduledNotificationCandidates,
  scheduledNotificationReminderEvents,
  scheduledTaskReminderCandidates,
  showReminderNotification,
  syncNotificationTriggers,
} from "./lib/reminders";
import {
  getNativeNotificationPermission,
  isNative,
  openNativeNotificationSettings,
  syncNativeReminders,
  toNativeEvents,
} from "./lib/nativeReminders";
import { reminderNotificationContent } from "./lib/reminderContent";
import {
  collectBackup,
  MAX_BACKUP_SIZE_BYTES,
  readBackupFile,
  validateBackupData,
} from "./lib/backupData";
import {
  PRESYNC_BACKUP_KEY,
  PRESYNC_IMAGES_OMITTED_KEY,
  PRESYNC_PROMPT_DEVICE_KEY,
  PRESYNC_SAFETY_DEVICE_KEY,
} from "./lib/driveRecordTransport";
import { inWH, whSpan, whStats } from "./lib/workingHours";
import { parseVoice } from "./lib/voice";
import { PinPad } from "./components/PinPad";
import { DeleteSeriesSheet } from "./components/DeleteSeriesSheet";
import { EditTaskSheet } from "./components/EditTaskSheet";
import { TaskFormSheet } from "./components/TaskFormSheet";
import { QuickAddSheet } from "./components/QuickAddSheet";
import { QuickAddCommandSheet } from "./components/QuickAddCommandSheet";
import { AddActivitySheet } from "./components/AddActivitySheet";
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
import { useSecurity } from "./hooks/useSecurity";
import { useHealth } from "./hooks/useHealth";
import { appendNotificationLogRows, useNotifications } from "./hooks/useNotifications";
import { toggleHabitDate, useFinance } from "./hooks/useFinance";
import { useTasks } from "./hooks/useTasks";
import { useAppUpdate } from "./hooks/useAppUpdate";
import { useDataExport } from "./hooks/useDataExport";
import { getLastSyncedAt, useDriveSync } from "./hooks/useDriveSync";
import { useTaskForm } from "./hooks/useTaskForm";
import { Card } from "./components/Card";
import { useVault } from "./components/VaultProvider";
import { Badge } from "./components/Badge";
import { Button } from "./components/Button";
import { Chip } from "./components/Chip";
import { IconButton } from "./components/IconButton";
import { Empty } from "./components/Empty";
import { Bar } from "./components/Bar";
import { Err } from "./components/Err";
import { Sheet } from "./components/Sheet";
import { TaskRow } from "./components/TaskRow";
import { Dash as DashboardView } from "./views/Dash";
import { ChartsView as ChartsViewComponent } from "./views/ChartsView";
import { ReportsView as ReportsViewComponent } from "./views/ReportsView";
import {
  Briefcase,
  CheckCircle2,
  Clock,
  Dumbbell,
  Film,
  History,
  Home as HomeIcon,
  Info,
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
  ShoppingCart,
  Sun,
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
const DEFAULT_MEAL_ROUTINES = [
  { meal_slot: "BREAKFAST", base_time: "08:00", default_offset_mins: 30, updated_at: 0 },
  { meal_slot: "LUNCH", base_time: "13:00", default_offset_mins: 30, updated_at: 0 },
  { meal_slot: "DINNER", base_time: "19:30", default_offset_mins: 30, updated_at: 0 },
  { meal_slot: "BEDTIME", base_time: "22:30", default_offset_mins: 0, updated_at: 0 },
];
const MEAL_LABELS = { BREAKFAST: "Breakfast", LUNCH: "Lunch", DINNER: "Dinner", BEDTIME: "Bedtime" };
const clockMinutes = (value) => {
  const [hours, minutes] = String(value || "08:00").split(":").map(Number);
  return hours * 60 + minutes;
};
const all7 = [1, 1, 1, 1, 1, 1, 1];

let pageMissedReminders = null;
const choreRe = /\b(clean|water|plant|laundry|trash|garbage|vacuum|mop|dish|sweep|dust|garden|bed)\b/i;
const CREDIT_LIMIT = 150000;
const DAY_MS = 24 * 60 * 60 * 1000;
const getPurgedRowIds = (before, after) => {
  const retainedIds = new Set((Array.isArray(after) ? after : []).map((row) => String(row?.id)));
  return new Set((Array.isArray(before) ? before : [])
    .filter((row) => row?.deleted === true && !retainedIds.has(String(row.id)))
    .map((row) => String(row.id)));
};
const removeObjectKeys = (value, ids) => {
  if (!value || typeof value !== "object" || Array.isArray(value) || !ids.size) return value;
  let next;
  for (const id of ids) {
    if (Object.prototype.hasOwnProperty.call(value, id)) {
      next ||= { ...value };
      delete next[id];
    }
  }
  return next || value;
};
const REM_DEF = { Personal: 30, Official: 30, Health: 30, Finance: 2880, Maintenance: 4320 };
const REM_OPTS = [[15, "15 min before"], [30, "30 min before"], [60, "1 hour before"], [1440, "1 day before"], [2880, "2 days before"], [4320, "3 days before"], [10080, "1 week before"], [20160, "2 weeks before"]];
const CURS = ["LKR", "INR", "USD", "EUR", "GBP", "AUD", "CAD", "SGD", "AED", "JPY"];
const detectCur = () => { try { const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "", rg = ((navigator.language || "").split("-")[1] || "").toUpperCase(); if (/Colombo/.test(tz) || rg === "LK") return "LKR"; if (/Kolkata|Calcutta/.test(tz) || rg === "IN") return "INR"; return { GB: "GBP", AU: "AUD", CA: "CAD", SG: "SGD", AE: "AED", JP: "JPY", DE: "EUR", FR: "EUR", IT: "EUR", ES: "EUR", NL: "EUR" }[rg] || "USD"; } catch (e) { return "USD"; } };
const MON3 = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const CLI_TPL = { PT: ["Dinner", "withfriends", "21:00", 120, "High"], PS: ["Shopping", "groceries", "18:00", 60, "Medium"], OT: ["ProjectTask", "officeWork", "09:00", 180, "High"], OM: ["TeamMeeting", "discussion", "10:30", 45, "High"], HC: ["DoctorCheckup", "hospital", "15:00", 30, "Medium"], FN: ["GymWorkout", "cardio", "07:00", 60, "Low"], HM: ["HomeCleaning", "livingroom", "16:00", 90, "Low"], FI: ["BillPayment", "onlineBank", "12:00", 15, "High"], MT: ["CarMaintenance", "garage", "11:00", 120, "Medium"], EN: ["MovieNight", "withfamily", "19:30", 120, "Low"] };
const cliTemplate = (k) => { const t = CLI_TPL[k] || CLI_TPL.PT, d = new Date(); d.setDate(d.getDate() + 1); return "=" + k + t[0] + "," + t[1] + "," + String(d.getDate()).padStart(2, "0") + MON3[d.getMonth()] + String(d.getFullYear()).slice(2) + "," + t[2] + "," + t[3] + "," + t[4]; };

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
<span className="font-semibold tabular-nums leading-none" style={{ fontSize: `calc(${ios ? 15 : 13}px * var(--fs-scale))` }}>{time}</span>
<span className="absolute left-1/2 rounded-full" style={{ transform: "translateX(-50%)", top: ios ? 11 : 9, width: ios ? 112 : 12, height: ios ? 32 : 12, background: "#000" }} />
<div className="flex items-center shrink-0" style={{ gap: 6 }}>
<svg width="17" height="11" viewBox="0 0 17 11" fill="currentColor" aria-label="Signal"><rect x="0" y="7" width="3" height="4" rx=".8" /><rect x="4.7" y="5" width="3" height="6" rx=".8" /><rect x="9.4" y="2.5" width="3" height="8.5" rx=".8" /><rect x="14" y="0" width="3" height="11" rx=".8" /></svg>
<span className="font-semibold leading-none" style={{ fontSize: `calc(${ios ? 12 : 11}px * var(--fs-scale))` }}>5G</span>
<svg width="26" height="12" viewBox="0 0 26 12" fill="none" aria-label="Battery"><rect x=".5" y=".5" width="22" height="11" rx="3.2" stroke="currentColor" opacity=".45" /><rect x="2" y="2" width="19" height="8" rx="2" fill="currentColor" /><path d="M24 4v4c.8-.3 1.5-1.1 1.5-2S24.8 4.3 24 4z" fill="currentColor" opacity=".5" /></svg>
</div>
</div>
);
};
const LIM = { title: 30, notes: 90 };
const isoToFmt = (iso, f) => { const [y, m, d] = iso.split("-"); return f === "DMY" ? d + "/" + m + "/" + y : y + "/" + m + "/" + d; };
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
const readLastActive = () => { try { const value = Number(localStorage.getItem(LAST_ACTIVE_KEY)); return value > 0 ? value : Date.now(); } catch (e) { return Date.now(); } };
const readPendingMissed = () => { try { const value = JSON.parse(localStorage.getItem(MISSED_PENDING_KEY) || "[]"); return Array.isArray(value) ? value.filter((event) => event && typeof event.key === "string" && Number.isFinite(event.when)) : []; } catch (e) { return []; } };
const PRI_BG = { Critical: "#B91C1C26", High: "#EF444426", Medium: "#F59E0B26", Low: "#10B98126" };
const makeMigrationDefaults = (today, existing = false) => ({
  extras: [], backlog: [], done: {}, taken: {},
  medications: [], freq: {},
  shift: 0, consultState: {}, off: {}, compact: false, snz: {}, dis: {}, remDef: REM_DEF,
  baseCur: detectCur(), autoRead: false, restS: 22, restE: 6,
  ledger: [], budget: 0, creditOpen: 0, mCredit: false,
  habits: [{ id: "h1", name: "Drink water", log: [] }, { id: "h2", name: "Workout", log: [] }, { id: "h3", name: "Read", log: [] }],
  goals: [{ id: "g1", name: "Buy Laptop", target: 150000, saved: 0 }],
  surplus: 0, notifOn: false, notifLog: [], hideDetailsOnLockScreen: true,
  hideTaskNotesOnLockScreen: true,
  checks: [{ id: "c1", text: "Milk", list: "Groceries", qty: 1, unit: "pcs", done: false, doneAt: null }, { id: "c2", text: "Eggs", list: "Groceries", qty: 1, unit: "pcs", done: false, doneAt: null }, { id: "c3", text: "Take out the trash", list: "Tasks", done: false }],
  notifs: [], touched: [], skipped: {}, creditPaid: 0, smallText: false, fontSize: "", profile: {}, emg: {}, vitals: [], savedAt: 0,
});

function App() {
return <Bootstrap />;
}

function Bootstrap() {
const vault = useVault();
if (!vault || vault.initialData === undefined) {
  return <main className="min-h-screen grid place-items-center" role="status">Loading ZenSchedule…</main>;
}
return <AppContent savedRaw={vault.initialData} />;
}

function AppContent({ savedRaw }) {
const vault = useVault();
const vaultRef = useRef(vault);
vaultRef.current = vault;
const vaultStorageRef = useRef(null);
if (!vaultStorageRef.current) {
  vaultStorageRef.current = createVaultStorage({ getVault: () => vaultRef.current });
}
const vaultStorage = vaultStorageRef.current;
const vaultMigrationRunning = useRef(false);
const SAVED = useMemo(
  () => migrate(savedRaw, makeMigrationDefaults(isoOf(new Date()), !!savedRaw)),
  [savedRaw],
);
const [syncRecords, setSyncRecords] = useState(() => SAVED.__syncRecords);
const [clock, setClock] = useState(new Date());
const todayNow = isoOf(clock);
const cliRef = useRef(null);
const cliRef2 = useRef(null);
const [navO, setNavO] = useState(false);
useEffect(() => {
  if (!navO) return undefined;
  const closeOnEscape = (event) => {
    if (event.key === "Escape") setNavO(false);
  };
  document.addEventListener("keydown", closeOnEscape);
  return () => document.removeEventListener("keydown", closeOnEscape);
}, [navO]);
const [gatePin, setGatePin] = useState("");
const [repF, setRepF] = useState({ p: "month", c: "All" });
const [workHrs, setWorkHrs] = useState(() => { try { const v = JSON.parse(lsGet("zs_wh", "null")); return v && v.start >= 0 && v.end >= 0 ? v : { ...DEFAULT_WH }; } catch (e) { return { ...DEFAULT_WH }; } });
const [isOverridden, setIsOverridden] = useState(() => lsGet("zs_whover", "0") === "1");
const [tab, setTab] = useState("agenda");
const [inventoryRows, setInventoryRows] = useState([]);
const [inventoryLoaded, setInventoryLoaded] = useState(false);
const inventoryImporting = useRef(new Set());
const [shoppingFocus, setShoppingFocus] = useState(0);
const [quickAddOpen, setQuickAddOpen] = useState(false);
const [quickAddText, setQuickAddText] = useState("");
const [quickAddSchedule, setQuickAddSchedule] = useState(null);
const [quickAddCommandOpen, setQuickAddCommandOpen] = useState(false);
const [addActivityOpen, setAddActivityOpen] = useState(false);
const [walletFocusAmount, setWalletFocusAmount] = useState(0);
const [mealRoutines, setMealRoutines] = useState(DEFAULT_MEAL_ROUTINES);
const [settingsProfileFocus, setSettingsProfileFocus] = useState(false);
const [plat, setPlat] = useState(REAL || "ios");
const [iCloudSaved, setICloudSaved] = useState(() => {
  try {
    return Number(localStorage.getItem("zs_icloud_backup_last")) > 0;
  } catch {
    return false;
  }
});
const [toast, setToast] = useState("");
const [remDef, setRemDef] = useState(SAVED.remDef || REM_DEF), [baseCur, setBaseCur] = useState(SAVED.baseCur || detectCur()), [autoRead, setAutoRead] = useState(!!SAVED.autoRead);
const [snack, setSnack] = useState(null), [snackSec, setSnackSec] = useState(5);
const [initialChecks] = useState(() => SAVED.checks || [
  { id: "c1", text: "Milk", list: "Groceries", done: false },
  { id: "c2", text: "Eggs", list: "Groceries", done: false },
  { id: "c3", text: "Take out the trash", list: "Tasks", done: false },
]);
const checksCollection = useTombstoned(initialChecks);
const { items: checks, rawItems: rawChecks, set: setChecks, replace: replaceChecks } = checksCollection;
const [histO, setHistO] = useState(false), [histF, setHistF] = useState("y"), [chkO, setChkO] = useState(false), [chkList, setChkList] = useState("Tasks"), [chkIn, setChkIn] = useState("");
useEffect(() => { if (!snack) return; setSnackSec(5); const i = setInterval(() => setSnackSec((x) => Math.max(0, x - 1)), 1000), t = setTimeout(() => setSnack(null), 5000); return () => { clearInterval(i); clearTimeout(t); }; }, [snack]);
const [fontSize, setFontSize] = useState(() => SAVED.fontSize || (SAVED.smallText ? "small" : "medium"));
const [profile, setProfile] = useState(() => SAVED.profile || {});
const [unl, setUnl] = useState(""), [pinIn, setPinIn] = useState("");
const { needRefresh, update, dismiss } = useAppUpdate();
useLayoutEffect(() => { applyFontSize(fontSize); }, [fontSize]);
useEffect(() => { const q = new URLSearchParams(location.search); if (q.get("add")) setManual(true); }, []);
const [repO, setRepO] = useState(false), [hgO, setHgO] = useState(false);
const [micHelp, setMicHelp] = useState(false), [restS, setRestS] = useState(SAVED.restS ?? 22), [restE, setRestE] = useState(SAVED.restE ?? 6);
const [selDate, setSelDate] = useState(todayNow);
const [cal, setCal] = useState(null), [calDay, setCalDay] = useState(todayNow);
const [theme, setTheme] = useState(() => { try { return localStorage.getItem("zs_theme") || "dark"; } catch (e) { return "dark"; } });
const [undo, setUndo] = useState(null), [snz, setSnz] = useState(SAVED.snz || {}), [dis, setDis] = useState(SAVED.dis || {}), [exp, setExp] = useState(false);
const completionTimer = useRef(null);
const pendingCompletion = useRef(null);
const [completionPolicy, setCompletionPolicy] = useState("PROMPT");
useEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem("zs_theme", theme); } catch (e) {} const m = document.querySelector("meta[name=theme-color]"); if (m) m.content = theme === "dark" ? "#0D0F12" : theme === "oled" ? "#000000" : "#F4F6F9"; }, [theme]);
const [listen, setListen] = useState(false);
const {
  cmdIn, cmdLog, logSeen, missedApplied, missedList, missedOpen, nfDate, nfTime, nfTitle, nfTried,
  notifLog, rawNotifLog, notifO, notifOn, notifSeen, notifs, rawNotifs, perm, setCmdIn, setCmdLog, setMissedList,
  setMissedOpen, setNfDate, setNfTime, setNfTitle, setNfTried, setNotifLog, setNotifO,
  replaceNotifLog, replaceNotifs, setNotifOn, setNotifs, setPerm, setTestRes,
  setTriggerStatus, setTriggerSupported, testRes, triggerStatus, triggerSupported,
} = useNotifications(SAVED);
const [hideDetailsOnLockScreen, setHideDetailsOnLockScreen] = useState(SAVED.hideDetailsOnLockScreen);
const [hideTaskNotesOnLockScreen, setHideTaskNotesOnLockScreen] = useState(SAVED.hideTaskNotesOnLockScreen);
const [nativePermission, setNativePermission] = useState("checking");
useEffect(() => {
  if (!isNative()) return undefined;
  let active = true;
  getNativeNotificationPermission()
    .then((permission) => { if (active) setNativePermission(permission); })
    .catch(() => { if (active) setNativePermission("denied"); });
  return () => { active = false; };
}, []);
const finance = useFinance(SAVED);
const {
  budEdit, budget, creditOpen, creditPaid, cpAmt, gAdd, gForm, goals, rawGoals, hName, habits, rawHabits, ledger, rawLedger,
  mCredit, setBudEdit, setBudget, setCreditOpen, setCreditPaid, setCpAmt, setGAdd, setGForm,
  setGoals, replaceGoals, setHName, setHabits, replaceHabits, setLedger, replaceLedger, setMCredit, setSurplus, setTxf, surplus, txf,
} = finance;
const {
  aCat, agendaCats, agendaDates, allItems, area, areaList, areaTiles, backlog, rawBacklog, badge, compact, deleteChoice,
  done, drawer, ed, extras, rawExtras, mAlreadyDid, mAmt, mCode, mCur, mDate, mDateS, mHeavy,
  mHH, mKeys, mMM, mMode, mNotes, mNum, mPri, mRate, mRem, mRemC, mRep, mRepM, mSched, mTitle, mTried,
  manual, mPay, off, openB, preview, priSheet, q, secs, selArea, selCat, shown, skipped, sortBy, sortPri,
  tasks, todayTasks, touched, vBacklog, vp, nextTaskId,
  setACat, setArea, setBacklog, replaceBacklog, setBadge, setCompact, setDeleteChoice, setDone, setDrawer,
  setEd, setExtras, replaceExtras, setMAlreadyDid, setMAmt, setMCode, setMCur, setMDate, setMDateS,
  setMHeavy, setMHH, setMKeys, setMMM, setMMode, setMNotes, setMNum, setMPay, setMPri, setMRate, setMRem,
  setMRemC, setMRep, setMRepM, setMSched, setMTitle, setMTried, setManual, setOff, setOpenB, setPriSheet,
  setQ, setSecs, setSkipped, setSortBy, setSortPri, setTouched, setVp, cli, setCli,
} = useTasks({ saved: SAVED, selectedDate: selDate, categories: CATS, formatTime: fmt, parseCommand: parse, defaultCurrency: SAVED.baseCur || detectCur() });
const snap = useRef({}), savedAt = useRef(0), first = useRef(true), recRef = useRef(null);
const taskCollectionsRef = useRef({ extras, backlog, rawExtras, rawBacklog });
useEffect(() => {
  taskCollectionsRef.current = { extras, backlog, rawExtras, rawBacklog };
}, [extras, backlog, rawExtras, rawBacklog]);
const flash = useCallback((m) => { setToast(m); setTimeout(() => setToast(""), m.endsWith(" · Google Drive") ? 2500 : 2600); }, []);
const markICloudBackupSaved = () => {
  setICloudSaved(true);
  try {
    localStorage.setItem("zs_icloud_backup_last", String(Date.now()));
  } catch (error) {
    flash("Backup was saved, but its local status could not be remembered: " + (error.message || "storage unavailable"));
  }
};
useEffect(() => {
  let active = true;
  initDb()
    .then(async () => {
      const [policy, routines] = await Promise.all([
        readCompletionPolicy(),
        query("SELECT meal_slot, base_time, default_offset_mins, updated_at FROM meal_routines ORDER BY CASE meal_slot WHEN 'BREAKFAST' THEN 1 WHEN 'LUNCH' THEN 2 WHEN 'DINNER' THEN 3 ELSE 4 END"),
      ]);
      if (!active) return;
      setCompletionPolicy(policy);
      if (routines.length) setMealRoutines(routines);
      const inventory = await query("SELECT id, item_name, category, current_quantity, pack_count, reorder_threshold, unit, notes, status_tag, is_purchased_today, purchased_at, previous_status_tag, updated_at FROM household_inventory ORDER BY is_purchased_today, updated_at DESC");
      if (!active) return;
      setInventoryRows(inventory);
      setInventoryLoaded(true);
    })
    .catch((error) => flash("Local app data could not be loaded: " + error.message));
  return () => { active = false; };
}, [flash]);
useEffect(() => {
  if (!inventoryLoaded) return;
  const knownIds = new Set(inventoryRows.map((row) => String(row.id)));
  const legacyRows = ledger.filter((row) =>
    row?.kind === "shopping" && row.deleted !== true
    && !knownIds.has(String(row.id))
    && !inventoryImporting.current.has(String(row.id)));
  if (!legacyRows.length) return;

  legacyRows.forEach((row) => inventoryImporting.current.add(String(row.id)));
  void (async () => {
    const imported = [];
    for (const row of legacyRows) {
      const now = Date.now();
      const importedRow = {
        id: String(row.id),
        item_name: String(row.name || row.item_name || "Shopping item"),
        category: ["Groceries", "Household", "Produce"].includes(row.category) ? row.category : "Groceries",
        current_quantity: isValidShoppingQty(row.qty) ? Number(row.qty) : 1,
        pack_count: Number.isSafeInteger(row.pack_count) && row.pack_count > 0
          ? row.pack_count
          : Math.max(1, Math.round(Number(row.qty) || 1)),
        reorder_threshold: 1,
        unit: row.unit || "unit",
        notes: String(row.notes || ""),
        status_tag: row.status_tag === "LOW_STOCK" ? "LOW_STOCK" : "IN_STOCK",
        is_purchased_today: row.bought ? 1 : 0,
        purchased_at: Number.isFinite(row.boughtAt) ? row.boughtAt : null,
        previous_status_tag: row.previousStatusTag || null,
        updated_at: now,
      };
      try {
        await insertRow("household_inventory", "id", importedRow);
        imported.push(importedRow);
      } catch (error) {
        inventoryImporting.current.delete(String(row.id));
        console.error("Could not migrate a shopping item to inventory", error);
        flash(`Shopping item could not be migrated: ${error.message}`);
      }
    }
    if (imported.length) {
      setInventoryRows((rows) => [
        ...imported.filter((item) => !rows.some((row) => row.id === item.id)),
        ...rows,
      ]);
    }
  })();
}, [inventoryLoaded, inventoryRows, ledger, flash]);
const startSnack = (text, fn) => setSnack({ text, fn, k: Date.now() });
const healthMeals = mealRoutines.map((meal) => [MEAL_LABELS[meal.meal_slot] || meal.meal_slot, clockMinutes(meal.base_time) - 480]);
const {
  adherence: adh, anchors, cForm, consult, consultState, deleteMedication, doses, emg, emgO,
  emptyMedForm, freq, mealCards, medEdit, medForm, medications, rawMedications, medSheet, openMedForm,
  addQuickMedication: createQuickMedication, saveMedication, saveConsultation, setCForm, setConsult, setConsultState, setEmg, setEmgO, setFreq,
  setMedicationFrequency, setMedEdit, setMedForm, replaceMedications, setMedSheet,
  setShift, setTaken, setSkippedDoses, skippedDoses, skipMedicationDose, setMedications, takeMedicationDose, setVf, setVitO, setVitals, replaceVitals, shift, taken, todayDoses, vf, rawVitals, vitals, vitO,
} = useHealth({ saved: { ...SAVED, shift: 0 }, selectedDate: selDate, today: todayNow, meals: healthMeals, days: all7, flash, startSnack });
useEffect(() => {
if (first.current) { first.current = false; savedAt.current = SAVED.savedAt || 0; }
else savedAt.current = Date.now();
const payload = { version:STORAGE_SCHEMA_VERSION, extras: rawExtras, backlog: rawBacklog, done, skipped, taken, skippedDoses, medications: rawMedications, freq, shift, consultState, off, compact, snz, dis, remDef, baseCur, autoRead, restS, restE, ledger: rawLedger, budget, creditOpen, mCredit, habits: rawHabits, goals: rawGoals, surplus, notifOn, notifLog: rawNotifLog, hideDetailsOnLockScreen, hideTaskNotesOnLockScreen, checks: rawChecks, notifs: rawNotifs, touched, creditPaid, fontSize, profile, emg, vitals: rawVitals, savedAt: savedAt.current, __syncRecords: syncRecords };
snap.current = payload;
vaultStorage.save(payload)
  .catch((error) => flash("Data could not be saved: " + (error.message || "storage unavailable")));
}, [rawExtras, rawBacklog, done, skipped, taken, skippedDoses, rawMedications, freq, shift, consultState, off, compact, snz, dis, remDef, baseCur, autoRead, restS, restE, rawLedger, budget, creditOpen, mCredit, rawHabits, rawGoals, surplus, notifOn, rawNotifLog, hideDetailsOnLockScreen, hideTaskNotesOnLockScreen, rawChecks, rawNotifs, touched, creditPaid, fontSize, profile, emg, rawVitals, syncRecords, vaultStorage]);
const applyData = async (raw) => {
let d = migrate(raw && typeof raw === "object" ? raw : {}, makeMigrationDefaults(todayNow));
replaceExtras(d.extras); replaceBacklog(d.backlog); setDone(d.done); setTaken(d.taken);
setSkippedDoses(d.skippedDoses || {});
replaceMedications(migrateMedications(d.medications, []));
setFreq(d.freq); setShift(d.shift); setConsultState(d.consultState); setOff(d.off); setCompact(d.compact);
setSnz(d.snz); setDis(d.dis); setRemDef(d.remDef); setBaseCur(d.baseCur); setAutoRead(d.autoRead);
setRestS(d.restS); setRestE(d.restE); replaceLedger(d.ledger); setBudget(d.budget); setCreditOpen(d.creditOpen); setMCredit(d.mCredit); setSkipped(d.skipped || {});
replaceHabits(d.habits); replaceGoals(d.goals); setSurplus(d.surplus); setNotifOn(d.notifOn); replaceNotifLog(d.notifLog); setHideDetailsOnLockScreen(d.hideDetailsOnLockScreen); setHideTaskNotesOnLockScreen(d.hideTaskNotesOnLockScreen); replaceChecks(d.checks);
replaceNotifs(d.notifs); setTouched(d.touched); setCreditPaid(d.creditPaid); setFontSize(d.fontSize || (d.smallText ? "small" : "medium")); setProfile(d.profile || {}); setEmg(d.emg); replaceVitals(d.vitals);
setSyncRecords(d.__syncRecords);
return d;
};
const {
  bioAvail, bioOn, bioRun, chooseMode, failPad, lockRemain, locked, loginDone, padBusy, padErr,
  padPress, padShake, padVal, pin, removePin, repLock, reportsUnlocked, resetPad, sec, secLen,
  setLock, setLocked, setPadVal, setRepLock, setReportsUnlocked, setSetLock, setSettingsUnlocked,
  setSetup, setup, setupDone, settingsUnlocked, verifyPin,
} = useSecurity({ savedPin: SAVED.pin, tab, flash });
const syncStateRef = useRef(false);
syncStateRef.current = !locked;
const canSync = useCallback(() => syncStateRef.current && vault.canAccess(), [vault.canAccess]);
const {
  open: dOpen, setOpen: setDOpen, connected, busy: dBusy, error: dErr,
  lastSyncedAt: driveLastSyncedAt,
  linked, autoSync, connectOrSync, identityReady, toggleAuto, disconnect: driveOff,
  close: closeDriveSheet,
  waitForIdle: waitForDriveIdle,
  cancelForVaultLock: cancelDriveForVaultLock,
} = useDriveSync({
  platform: plat,
  canSync,
  flash,
  clock,
  rawExtras, rawBacklog, rawMedications, done, skipped, taken, freq, shift, consultState, off, compact,
  snz, dis, remDef, baseCur, autoRead, restS, restE, rawLedger, budget, creditOpen, mCredit,
  rawHabits, rawGoals, surplus, notifOn, rawNotifLog, rawChecks, rawNotifs, touched, creditPaid, fontSize, profile, emg, rawVitals, syncRecords,
});
useEffect(() => vault.registerBeforeLock(async () => {
  cancelDriveForVaultLock();
  await waitForDriveIdle();
  await vaultStorage.flush();
}), [cancelDriveForVaultLock, vault.registerBeforeLock, vaultStorage, waitForDriveIdle]);
const startVoice = () => { const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) { flash("Voice input isn't supported in this browser. Try Chrome or Safari."); return; } if (listen) { recRef.current && recRef.current.stop(); return; } const r = new SR(); r.lang = navigator.language || "en-US"; r.interimResults = true; r.continuous = false; r.onstart = () => setListen(true); r.onresult = (e) => { const t = Array.from(e.results).map((x) => x[0].transcript).join(" ").trim(); setMTitle((t.charAt(0).toUpperCase() + t.slice(1)).slice(0, LIM.title)); if (e.results[e.results.length - 1].isFinal) { const pv = parseVoice(t, { baseCur, today: todayNow, weekday: clock.getDay() }); setMTitle(pv.title.slice(0, LIM.title)); setMNotes(pv.notes.slice(0, LIM.notes)); setMCode(pv.code); if (pv.amt != null) { setMAmt(String(pv.amt)); setMCur(pv.cur); if (pv.cur === baseCur) setMRate(""); } if (pv.date) setMDate(pv.date); if (pv.time != null) { setMSched(true); setMHH(p2(Math.floor(pv.time / 60))); setMMM(p2(pv.time % 60)); } setVp({ heard: t, ...pv }); } }; r.onerror = (e) => { setListen(false); if (e.error === "not-allowed" || e.error === "service-not-allowed") setMicHelp(true); else flash(e.error === "no-speech" ? "I didn't hear anything. Tap Voice Add and try again." : "Didn't catch that. Please try again."); }; r.onend = () => setListen(false); recRef.current = r; try { r.start(); } catch (e) { setListen(false); } };
const startQuickAddVoice = () => {
  setQuickAddOpen(true);
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    flash("Voice input isn't supported in this browser. Try Chrome or Safari.");
    return;
  }
  if (listen) {
    recRef.current?.stop();
    return;
  }
  const recognition = new SpeechRecognition();
  recognition.lang = navigator.language || "en-US";
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.onstart = () => setListen(true);
  recognition.onresult = (event) => {
    const text = Array.from(event.results).map((result) => result[0].transcript).join(" ").trim();
    setQuickAddText(text);
  };
  recognition.onerror = (event) => {
    setListen(false);
    if (event.error === "not-allowed" || event.error === "service-not-allowed") setMicHelp(true);
    else flash(event.error === "no-speech" ? "I didn't hear anything. Try again." : "Didn't catch that. Please try again.");
  };
  recognition.onend = () => setListen(false);
  recRef.current = recognition;
  try {
    recognition.start();
  } catch (error) {
    setListen(false);
    flash("Voice input couldn't start: " + error.message);
  }
};
useEffect(() => { const i = setInterval(() => setClock(new Date()), 5000); return () => clearInterval(i); }, []);
const secCats = CATS.map((c) => [c, allItems.filter((t) => t.cat === c).length + (c === "Health" ? medications.length : 0)]).filter((x) => x[1]);
const sectionCategories = secCats.map(([category]) => category);
const sectionVisibility = getSectionVisibility(off, sectionCategories);
const updateSectionVisibility = (updater) => {
  setOff((currentOff) => updater(currentOff, sectionCategories));
};
const showAllSections = () => updateSectionVisibility(showAllSectionCategories);
const hideAllSections = () => updateSectionVisibility(hideAllSectionCategories);
const toMin = (s) => { const m = s && s.match(/^(\d{1,2}):(\d{2})$/); if (!m) return null; const h = +m[1], n = +m[2]; return h < 24 && n < 60 ? h * 60 + n : null; };
const create = ({ code, title, notes = "", date, time, pri, extra = {}, completed = false, id: suppliedId }) => {
const cat = CODES[code];
const p = pri ? pri[0].toUpperCase() + pri.slice(1).toLowerCase() : "Medium";
if (time != null) {
const id = suppliedId || nextTaskId(code);
setExtras((e) => [...e, { id, code, cat, title, notes, t: time, flex: false, date: date || selDate, pri: p, ...extra }]);
if (completed) setDone((d) => ({ ...d, [id]: date || selDate }));
flash(completed ? id + " logged as completed" : id + " scheduled" + ((date || selDate) !== todayNow ? " on " + (date || selDate) : " today") + " at " + fmt(time));
} else {
const id = nextTaskId("BK");
setBacklog((b) => [...b, { id, code, cat, title, notes: notes || (date ? "Due " + date : ""), pri: p, ...extra }]);
flash(id + " saved to backlog");
}
};
const categoryCode = (category) => ({ Personal:"PT", Official:"OT", Health:"HC", Fitness:"FN", Home:"HM", Finance:"FI", Maintenance:"MT", Entertainment:"EN" }[category] || "OT");
const addBacklog = (cat, title, notes = "") => create({ code: categoryCode(cat), title, notes });
const moveTaskBetween = (id, destination, sourceItem) => {
  const { extras: currentExtras, backlog: currentBacklog, rawExtras: currentRawExtras, rawBacklog: currentRawBacklog } = taskCollectionsRef.current;
  const source = destination === "extras" ? currentBacklog : currentExtras;
  if (!source.some((item) => item.id === id)) return false;
  const moved = moveTombstonedBetween(currentRawExtras, currentRawBacklog, id, destination, sourceItem);
  if (!moved.moved) return false;
  replaceExtras(moved.extras);
  replaceBacklog(moved.backlog);
  return true;
};
const schedule = (item) => {
const used = new Set(tasks.filter((t) => t.date === selDate).map((t) => t.t));
let t = 720;
while (used.has(t)) t += 30;
const scheduled = { ...item, t, flex: true, date: selDate, pri: item.pri || "Medium" };
if (moveTaskBetween(item.id, "extras", scheduled)) {
  startSnack("Scheduled " + item.title, () => moveTaskBetween(item.id, "backlog", item));
}
};
const isLocked = (id) => !!done[id] && done[id] !== todayNow;
const finalizeCompletion = async (action, record = pendingCompletion.current) => {
  if (!record) return;
  if (completionTimer.current) completionTimer.current();
  completionTimer.current = null;
  pendingCompletion.current = null;
  setUndo(null);
  if (record.type === "dose") {
    if (action === "UNDO") {
      setTaken((current) => {
        const next = { ...current };
        delete next[record.id + "|" + record.date];
        return next;
      });
      setMedications((items) => items.map((item) => item.id === record.medicationId
        ? { ...item, day: Math.max(0, item.day - 1), updatedAt: Date.now() }
        : item));
    }
    try {
      await applyDoseCompletionAction(record.id, action);
    } catch (error) {
      flash("Dose completion could not be saved: " + error.message);
    }
    return;
  }
  if (action === "UNDO") {
    setDone((current) => { const next = { ...current }; delete next[record.id]; return next; });
  } else if (action === "DELETE") {
    setExtras((items) => items.filter((item) => item.id !== record.id));
    setBacklog((items) => items.filter((item) => item.id !== record.id));
    setDone((current) => { const next = { ...current }; delete next[record.id]; return next; });
  } else {
    setExtras((items) => items.map((item) => item.id === record.id ? { ...item, deleted: true } : item));
    setBacklog((items) => items.map((item) => item.id === record.id ? { ...item, deleted: true } : item));
  }
  try {
    await applyTaskCompletionAction(record.id, action);
  } catch (error) {
    flash("Task completion could not be saved: " + error.message);
  }
};
const showCompletionToast = (record) => {
  const previous = pendingCompletion.current;
  if (previous) void finalizeCompletion(completionActionForTimeout(previous.policy), previous);
  const pending = { ...record, policy: completionPolicy, k: Date.now() };
  pendingCompletion.current = pending;
  setUndo(pending);
  completionTimer.current = scheduleCompletionTimeout(() => {
    void finalizeCompletion(completionActionForTimeout(pending.policy), pending);
  });
};
useEffect(() => () => {
  if (completionTimer.current) completionTimer.current();
}, []);
const markTaskCompleted = (task) => {
  const completedAt = Date.now();
  setSkipped((current) => { const next = { ...current }; delete next[task.id]; return next; });
  setDone((current) => ({ ...current, [task.id]: todayNow }));
  updateRow("dynamic_tasks", "id", task.id, {
    is_completed: 1,
    completed_at: completedAt,
  }).catch((error) => flash("Task completion could not be saved: " + error.message));
  showCompletionToast({ type: "task", id: task.id, title: task.title, completedAt });
};
const toggleDone = (t) => {
setTouched((x) => (x.includes(t.id) ? x : [...x, t.id]));
if (done[t.id]) {
  if (isLocked(t.id) && !confirm("Unlock this past completed item and correct it?")) return;
  if (pendingCompletion.current?.type === "task" && pendingCompletion.current.id === t.id) {
    void finalizeCompletion("UNDO");
    setSkipped((s) => { const n = { ...s }; delete n[t.id]; return n; });
    return;
  }
  setDone((d) => { const n = { ...d }; delete n[t.id]; return n; });
  setSkipped((s) => { const n = { ...s }; delete n[t.id]; return n; });
  setUndo(null);
  return;
}
setSkipped((s) => { const n = { ...s }; delete n[t.id]; return n; });
markTaskCompleted(t);
};
const completeTask = (task) => {
  if (isLocked(task.id) && !confirm("Unlock this past completed item and mark it completed again?")) return;
  markTaskCompleted(task);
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
const remOf = (t) => (t.rem != null ? t.rem : remDef[grpOf(t.cat)] ?? 30);
const remLabel = (m) => (m % 10080 === 0 ? m / 10080 + " week" + (m > 10080 ? "s" : "") : m % 1440 === 0 ? m / 1440 + " day" + (m > 1440 ? "s" : "") : m % 60 === 0 ? m / 60 + " hour" + (m > 60 ? "s" : "") : m + " min");
const isPastSchedule = (date, time) => date < todayNow || (date === todayNow && time <= nowMin);
const choreSug = /water|dish|bed|trash|garbage/i.test(mTitle) ? "daily" : "weekly";
const dfmt = "DMY"; // single global date format (DD/MM/YYYY)
useEffect(() => { setMDateS(isoToFmt(mDate, dfmt)); }, [mDate, dfmt]);
const {
  applyTemplate, pickRecent, fillCli, press, homeClashes, mTime, mHomeWarn, burnout,
  dfErr, cliErrs, mErrs, mBlocked, edErrs,
  confirmManual, runCli, openEd, saveEdit,
} = useTaskForm({
  tasks, recentTasks: extras, allItems, nextTaskId, moveTaskBetween, startSnack,
  categories: CODES, shortcuts: CLI_TPL, cliTemplate, noteLimit: LIM.notes,
  fmt, flash, today: todayNow, dateFormat: dfmt,
  mCode, mTitle, mNotes, mDate, mDateS, mHH, mMM, mNum, mSched, mHeavy,
  mTried, mAlreadyDid, mPri, mAmt, mCur, mRate, mRem, mRemC, mRep, mRepM, mPay, mCredit,
  baseCurrency: baseCur, restS, restE, preview, cli, selectedDate: selDate, toMin,
  choreRe, isLocked, done, ed, extras, backlog, touched, create,
  setMTitle, setMCode, setMHeavy, setMPri, setMNotes, setMDate,
  setMHH, setMMM, setMNum, setCli, setBadge, setManual, setMTried, setMRem, setMRemC, setMPay,
  setMCredit, setMRepM, setMRep, setMAmt, setMRate, setMSched,
  setMAlreadyDid, setMKeys, setExtras, setBacklog, setDone, setTouched, setEd,
});
const mPastWarning = mSched && !mAlreadyDid && isPastSchedule(mDate, mTime);
const validateNotif = (title, dateIso, minutes) => { if (!String(title).trim()) return "Title is required"; if (String(title).trim().length > 40) return "Title is too long (max 40 characters)"; if (!dateIso) return "Date must be in DD/MM/YYYY format"; if (minutes == null) return "Time must be in 24-hour HH:mm format (e.g. 14:30)"; if (new Date(dateIso + "T00:00:00").getTime() + minutes * 60000 <= Date.now()) return "That date and time is in the past"; return ""; };
const saveNotif = (title, dateIso, minutes, metadata = {}) => { const err = validateNotif(title, dateIso, minutes); if (err) return err; setNotifs((n) => [...n, { ...metadata, id: createDeviceScopedId("N"), title: String(title).trim(), date: dateIso, t: minutes }]); return ""; };
const sysNotify = (title, body) => { const o = { body, icon: "icon-192.png", tag: "zs-" + Date.now() }; const reg = navigator.serviceWorker && navigator.serviceWorker.getRegistration ? navigator.serviceWorker.getRegistration() : Promise.resolve(null); return reg.then((r) => showReminderNotification(r, title, o, window.Notification)); };
const testNotif = async () => { let msg, ok = false; if (!("Notification" in window)) msg = "This browser doesn't support notifications."; else { let p = Notification.permission; if (p === "default") { p = await Notification.requestPermission(); setPerm(p); } if (p !== "granted") msg = "Notifications are blocked. Allow them in your browser's site settings, then test again."; else { try { await sysNotify("ZenSchedule test", "If you can see this, notifications are working \u2713"); ok = true; msg = "Test notification sent at " + fmt(nowMin) + ". If nothing appeared, check Do Not Disturb and your device's notification settings."; } catch (e) { msg = "Couldn't show the notification: " + (e && e.message ? e.message : "unknown error"); } } } setTestRes({ ok, msg }); flash(ok ? "Test notification sent" : "Test failed"); return { ok, msg }; };
const parseCmd = (line) => { const [c, ...r] = line.trim().split(/\s+/); return { cmd: (c || "").toLowerCase(), body: r.join(" ") }; };
const sortedN = [...notifs].sort((a, b) => (a.date + p2(Math.floor(a.t / 60)) + p2(a.t % 60)).localeCompare(b.date + p2(Math.floor(b.t / 60)) + p2(b.t % 60)));
const runCmd = async (line) => { if (!line.trim()) return; const { cmd, body } = parseCmd(line); let out = "", ok = true; if (cmd === "help") out = 'notify "Title" DD/MM/YYYY HH:mm   schedule a notification\nnotify "Title" tomorrow 09:00      relative date\nlist                              show scheduled\ndelete <number|id>                remove one\ntest                              send a test alert\nstatus                            permission status\nclear                             clear this screen'; else if (["notify", "add", "set", "schedule"].includes(cmd)) { const a = parseNotifArgs(body, todayNow), err = saveNotif(a.title, a.date, a.minutes); if (err) { ok = false; out = "\u2717 " + err + '\n  usage: notify "Title" DD/MM/YYYY HH:mm'; } else out = '\u2713 Scheduled "' + a.title + '" for ' + isoToFmt(a.date, "DMY") + " " + fmt(a.minutes); } else if (cmd === "list") out = sortedN.length ? sortedN.map((n, i) => i + 1 + ". [" + n.id + "] " + n.title + " \u2014 " + isoToFmt(n.date, "DMY") + " " + fmt(n.t)).join("\n") : "No notifications scheduled."; else if (cmd === "delete" || cmd === "rm") { const k = body.trim(), it = sortedN[+k - 1] || sortedN.find((n) => n.id.toLowerCase() === k.toLowerCase()); if (!it) { ok = false; out = "\u2717 No notification matches \"" + k + "\". Use list to see numbers."; } else { setNotifs((n) => n.filter((x) => x.id !== it.id)); out = '\u2713 Deleted "' + it.title + '"'; } } else if (cmd === "status" || cmd === "perm") out = "Notification permission: " + perm; else if (cmd === "test") { const r = await testNotif(); ok = r.ok; out = (r.ok ? "\u2713 " : "\u2717 ") + r.msg; } else if (cmd === "clear") { setCmdLog([]); setCmdIn(""); return; } else { ok = false; out = "\u2717 Unknown command \"" + cmd + "\". Type help."; } setCmdLog((l) => [...l, { c: line.trim(), o: out, ok }].slice(-30)); setCmdIn(""); if (cmd !== "help" && cmd !== "list" && cmd !== "test") flash(out.split("\n")[0]); };
useEffect(() => { try { localStorage.setItem("zs_replock", repLock ? "1" : "0"); localStorage.setItem("zs_setlock", setLock ? "1" : "0"); } catch (e) {} }, [repLock, setLock]);
useEffect(() => { if (tab !== "settings") { setSettingsUnlocked(false); setSettingsProfileFocus(false); } if (tab !== "reports") setReportsUnlocked(false); setGatePin(""); }, [tab]);
const hasReportAccess = !pin || !repLock || reportsUnlocked, hasSettingsAccess = !pin || !setLock || settingsUnlocked;
useEffect(() => {
  if (tab === "settings" && settingsProfileFocus && hasSettingsAccess) {
    setSettingsProfileFocus(false);
  }
}, [tab, settingsProfileFocus, hasSettingsAccess]);
useEffect(() => { try { localStorage.setItem("zs_wh", JSON.stringify(workHrs)); localStorage.setItem("zs_whover", isOverridden ? "1" : "0"); } catch (e) {} }, [workHrs, isOverridden]);
const effWH = getWH(isOverridden, workHrs), effSpan = whSpan(effWH);
const setWhPart = (k, part, val) => { const cur = workHrs[k], h = part === "h" ? +val : Math.floor(cur / 60), mi = part === "m" ? +val : cur % 60, nx = { ...workHrs, [k]: h * 60 + mi }; if (nx.end <= nx.start) { flash("End time must be later than start time."); return; } setWorkHrs(nx); };
const recentTitles = [...new Set([...extras].reverse().map((t) => t.title))].slice(0, 40);
const PRI_COL = { Critical: C.red, High: C.red, Medium: C.am, Low: C.em };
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
const spokenTimes = (str) => String(str || "").replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g, (_, h, mi) => say12(+h * 60 + +mi));
const readText = (a) => a.kind + ": " + spokenTimes(a.title) + ", at " + say12(a.at) + (a.notes ? ". " + spokenTimes(a.notes) : "") + (a.mins > 1 ? ". Starts in " + remLabel(Math.round(a.mins)) : ".");
const speak = (txt) => { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = navigator.language || "en-US"; speechSynthesis.speak(u); } catch (e) { flash("Read aloud isn't supported in this browser."); } };
const isPaid = (t) => !!done[t.id] || t.pay === "Paid", fm = (n) => Math.round(n).toLocaleString();
const finItems = todayTasks.filter((t) => t.amt != null), sumOf = (a) => a.reduce((x, t) => x + baseAmt(t, baseCur), 0);
const finTotal = { n: finItems.length, sum: sumOf(finItems), paid: sumOf(finItems.filter(isPaid)), pend: sumOf(finItems.filter((t) => !isPaid(t))) }, finAllPend = sumOf(tasks.filter((t) => t.amt != null && !isPaid(t)));
const monthKey = todayNow.slice(0, 7);
const shoppingRows = inventoryRows.map((row) => ({
  ...row,
  kind: "shopping",
  name: row.item_name,
  qty: row.current_quantity,
  bought: Number(row.is_purchased_today) === 1,
  boughtAt: row.purchased_at,
  previousStatusTag: row.previous_status_tag,
}));
const fRows = [...ledger.filter((row) => row.kind !== "shopping" && (row.date || "").startsWith(monthKey)).map((l) => ({ k: l.id, name: l.name, amt: l.amt, inc: l.inc, credit: l.credit, led: true })), ...tasks.filter((t) => t.amt != null && (t.date || "").startsWith(monthKey)).map((t) => ({ k: t.id, name: t.title, amt: baseAmt(t, baseCur), inc: false, credit: !!t.credit }))];
const { income: totInc, expenses: totExp, creditUsed: txCreditUsed } = ledgerTotals(fRows);
const net = totInc - totExp;
const credUsed = Math.max(0, creditOpen + txCreditUsed - creditPaid);
const bPct = budget > 0 ? Math.min(100, Math.round((totExp / budget) * 100)) : 0, cPct = Math.min(100, Math.round((credUsed / CREDIT_LIMIT) * 100));
const addTx = () => {
 if (txf.shopping) {
   if (!txf.name.trim() || !isValidShoppingQty(txf.qty)) return false;
   setLedger((rows) => [...rows, {
     id: createDeviceScopedId("S"),
     kind: "shopping",
     name: txf.name.trim(),
     qty: Number(txf.qty),
     unit: txf.unit,
     bought: false,
     boughtAt: null,
     amount: null,
     date: todayNow,
   }]);
   setTxf({ name: "", amt: "", inc: false, credit: false, shopping: true, qty: "1", unit: txf.unit });
   flash("Added to shopping list");
   return true;
 }
 if (!txf.name.trim() || !(+txf.amt > 0)) { flash("Enter a name and an amount"); return false; }
 setLedger((l) => [...l, { id: createDeviceScopedId("L"), name: txf.name.trim(), amt: +txf.amt, inc: txf.inc, credit: !txf.inc && txf.credit, date: todayNow }]);
 setTxf({ name: "", amt: "", inc: false, credit: false, shopping: false, qty: "1", unit: txf.unit });
 flash("Added to Finance overview");
 return true;
};
const deleteTaskItems = (item, scope = "one") => {
  const all = [...extras, ...backlog];
  const targets = taskSeriesTargets(all, item, scope);
  if (!targets.length) return;
  const scheduled = extras.filter((task) => targets.some((target) => target.id === task.id));
  const unassigned = backlog.filter((task) => targets.some((target) => target.id === task.id));
  setExtras((items) => removeTaskTargets(items, targets));
  setBacklog((items) => removeTaskTargets(items, targets));
  setEd(null);
  setDeleteChoice(null);
  startSnack(
    targets.length === 1 ? "Deleted " + item.title : "Deleted " + targets.length + " occurrences",
    () => {
      setExtras((items) => [...items, ...scheduled.filter((task) => !items.some((existing) => existing.id === task.id))]);
      setBacklog((items) => [...items, ...unassigned.filter((task) => !items.some((existing) => existing.id === task.id))]);
    },
  );
};
const openDeleteChoice = (item) => {
  if (!item) return;
  if (isLocked(item.id) && !confirm("Delete this completed past item? Its completion record will be kept.")) return;
  setEd(null);
  if (item.seriesId) setDeleteChoice(item);
  else deleteTaskItems(item, "one");
};
const addCheck = (item) => {
 if (chkList === "Groceries") {
   if (!item?.text?.trim() || !(item.qty > 0)) return false;
   setChecks((current) => [...current, { id: createDeviceScopedId("c"), text: item.text.trim().slice(0, 40), list: chkList, qty: item.qty, unit: item.unit, done: false, doneAt: null }]);
   setChkIn("");
   return true;
 }
 if (!chkIn.trim()) return false;
 setChecks((c) => [...c, { id: createDeviceScopedId("c"), text: chkIn.trim().slice(0, 40), list: chkList, done: false }]);
 setChkIn("");
 return true;
};
const toggleCheck = (it) => {
 const done = !it.done;
 const doneAt = it.list === "Groceries" ? (done ? Date.now() : null) : it.doneAt;
 setChecks((c) => c.map((x) => (x.id === it.id ? { ...x, done, ...(it.list === "Groceries" ? { doneAt } : {}) } : x)));
 if (!it.done) startSnack("\u201c" + it.text + "\u201d completed", () => setChecks((c) => c.map((x) => (x.id === it.id ? { ...x, done: false, ...(it.list === "Groceries" ? { doneAt: null } : {}) } : x))));
};
const delCheck = (it) => { setChecks((c) => c.filter((x) => x.id !== it.id)); startSnack("Deleted \u201c" + it.text + "\u201d", () => setChecks((c) => [...c, it])); };
const editCheck = (it, fields) => { setChecks((c) => c.map((x) => (x.id === it.id ? { ...x, ...fields } : x))); };
const delHist = (items) => {
  if (!items.length) return;
  const taskIds = items.filter((item) => item.kind === "task").map((item) => item.id);
  const notificationIds = items.filter((item) => item.kind === "alert").map((item) => item.id);
  const deletedTasks = extras.filter((task) => taskIds.includes(task.id));
  const deletedNotifications = notifLog.filter((notification) => notificationIds.includes(notification.id));
  setExtras((current) => current.filter((task) => !taskIds.includes(task.id)));
  setNotifLog((current) => current.filter((notification) => !notificationIds.includes(notification.id)));
  startSnack(
    items.length === 1 ? "Deleted \u201c" + items[0].text + "\u201d" : "Deleted " + items.length + " items",
    () => {
      setExtras((current) => [...current, ...deletedTasks]);
      setNotifLog((current) => appendNotificationLogRows(current, deletedNotifications));
    },
  );
};
const payCredit = () => { const v = +cpAmt; if (!(v > 0)) { flash("Enter a payment amount"); return; } if (v > credUsed) { flash("Payment is more than the credit balance"); return; } setCreditPaid((x) => x + v); setCpAmt(""); flash("Credit payment recorded"); };
const getRate = () => { fetch("https://open.er-api.com/v6/latest/" + mCur).then((r) => r.json()).then((d) => { const v = d.rates && d.rates[baseCur]; if (v) { setMRate(String(+v.toFixed(4))); flash("Live rate loaded"); } else flash("Rate not available. Enter it manually."); }).catch(() => flash("You're offline. Enter the rate manually.")); };
const shareToday = () => { const L = todayTasks.map((t) => (t.t != null ? fmt(t.t) + " " : "") + t.title + (done[t.id] ? " \u2713" : "")); window.open("https://wa.me/?text=" + encodeURIComponent("ZenSchedule \u00b7 " + selDate + "\n" + (L.join("\n") || "No tasks")), "_blank"); };
const downloadPlaintextBackup = async () => {
  const saved = await collectBackup(snap.current);
  const json = JSON.stringify(saved);
  const tooLarge = new Blob([json]).size > MAX_BACKUP_SIZE_BYTES;
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "zenschedule-backup-" + todayNow + ".json";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { tooLarge };
};
const backupJson = async () => {
  try {
    const { tooLarge } = await downloadPlaintextBackup();
    flash(tooLarge ? "Backup downloaded · note: larger than 8 MB" : "Backup downloaded");
  } catch (error) {
    flash("Backup could not be created: " + (error.message || "unknown error"));
  }
};
const enableDeviceEncryption = async (passphrase) => {
  if (vaultMigrationRunning.current) throw new Error("On-device encryption is already in progress.");
  vaultMigrationRunning.current = true;
  try {
    await downloadPlaintextBackup();
    const result = await vaultStorage.migrateToVault(
      snap.current,
      passphrase,
      vault.activateVault,
    );
    flash(result.cleanupWarning
      ? "Encryption enabled"
      : "On-device data encrypted");
  } finally {
    vaultMigrationRunning.current = false;
  }
};
const disableDeviceEncryption = async (passphrase) => {
  if (vaultMigrationRunning.current) {
    throw new Error("Wait for on-device encryption to finish before turning it off.");
  }
  vaultMigrationRunning.current = true;
  try {
    await downloadPlaintextBackup();
    const result = await vaultStorage.migrateFromVault(
      passphrase,
      ({ state }) => vault.disableVault(state),
    );
    if (result.cleanupWarning) {
      flash("Encryption turned off; local cleanup is pending: " + result.cleanupWarning);
    } else {
      flash("Encryption turned off");
    }
  } finally {
    vaultMigrationRunning.current = false;
  }
};
const restoreJson = async (e) => {
  const f = e.target.files && e.target.files[0];
  e.target.value = "";
  if (!f) return false;
  try {
    const tx = await readBackupFile(f);
    const data = validateBackupData(JSON.parse(tx));
    const d = await applyData(data);
    await vaultStorage.save(d);
    flash("Backup restored");
    return true;
  } catch (error) {
    if (error?.code === "INVALID_BACKUP" || error instanceof SyntaxError) {
      flash("That isn't a valid ZenSchedule backup");
    } else {
      flash("Backup could not be restored: " + (error.message || "unknown error"));
    }
    return false;
  }
};
const clearAll = () => {
  if (vaultMigrationRunning.current) {
    flash("Wait for on-device encryption to finish before clearing data.");
    return;
  }
  (async () => {
    for (const key of [
      LS_KEY,
      LAST_ACTIVE_KEY,
      MISSED_PENDING_KEY,
      PRESYNC_BACKUP_KEY,
      PRESYNC_IMAGES_OMITTED_KEY,
      PRESYNC_PROMPT_DEVICE_KEY,
      PRESYNC_SAFETY_DEVICE_KEY,
      VAULT_MIGRATION_BACKUP_KEY,
    ]) {
      await vaultStorage.removeKey(key);
    }
    location.reload();
  })().catch((error) => flash("Data could not be cleared: " + (error.message || "storage unavailable")));
};
const toggleHabit = (id) => setHabits((hs) => toggleHabitDate(hs, id, todayNow));
const addHabit = () => { if (!hName.trim()) return; setHabits((h) => [...h, { id: createDeviceScopedId("h"), name: hName.trim().slice(0, 30), log: [] }]); setHName(""); };
const addGoal = () => { if (!gForm.name.trim() || !(+gForm.target > 0)) { flash("Enter a goal name and target amount"); return; } const target = +gForm.target, take = Math.min(surplus, target); setGoals((g) => [...g, { id: createDeviceScopedId("g"), name: gForm.name.trim().slice(0, 30), target, saved: take }]); if (take > 0) { setSurplus((x) => x - take); flash(fm(take) + " allocated from Unallocated Surplus"); } setGForm({ name: "", target: "" }); };
const allocGoal = (id) => { const v = +gAdd[id]; if (!(v > 0)) { flash("Enter an amount to save"); return; } const i0 = goals.findIndex((g) => g.id === id), order = [...goals.slice(i0), ...goals.slice(0, i0)], add = {}; let left = v; for (const g of order) { if (left <= 0) break; const put = Math.min(Math.max(0, g.target - g.saved), left); if (put > 0) { add[g.id] = put; left -= put; } } setGoals((gs) => gs.map((g) => (add[g.id] ? { ...g, saved: Math.min(g.target, g.saved + add[g.id]) } : g))); if (left > 0.005) setSurplus((x) => x + left); setGAdd((a) => ({ ...a, [id]: "" })); const moved = order.filter((g) => add[g.id] && g.id !== id).map((g) => g.name); flash(left > 0.005 ? "All goals are full. " + fm(left) + " added to Unallocated Surplus" : moved.length ? "Overflow moved to: " + moved.join(", ") : "Savings added"); };
const enableNotif = () => { if (!("Notification" in window)) { flash("Notifications aren't supported in this browser."); return; } Notification.requestPermission().then((r) => { setNotifOn(r === "granted"); flash(r === "granted" ? "Notifications enabled" : "Notifications blocked. Allow them in site settings."); }); };
const setBrowserNotifications = async (enabled) => {
  if (!enabled) {
    setNotifOn(false);
    try {
      const registration = await navigator.serviceWorker?.getRegistration?.();
      if (registration && typeof window.TimestampTrigger === "function") {
        await syncNotificationTriggers(registration, [], window.TimestampTrigger);
      }
      setTriggerStatus("Browser notifications are off.");
    } catch (error) {
      setTriggerStatus(`Browser notifications were turned off, but triggers could not be cleared: ${error.message || "unknown error"}.`);
    }
    return { permission: perm, enabled: false };
  }
  if (!("Notification" in window)) {
    setPerm("unsupported");
    setNotifOn(false);
    return { permission: "unsupported", enabled: false };
  }
  let permission = Notification.permission;
  if (permission === "default") permission = await Notification.requestPermission();
  setPerm(permission);
  const enabledNow = permission === "granted";
  setNotifOn(enabledNow);
  return { permission, enabled: enabledNow };
};
const openNativeSettings = async () => {
  try {
    const permission = await openNativeNotificationSettings();
    setNativePermission(permission);
  } catch {
    setNativePermission("denied");
  }
};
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
const alarm = [...tasks.filter((t) => t.deleted !== true && t.t != null && t.date && !done[t.id] && !skipped[t.id] && !off[t.cat]).map((t) => ({ key: t.id + todayNow, title: t.title, notes: t.notes || "", at: t.t, mins: (new Date(t.date + "T00:00:00").getTime() + t.t * 60000 - clock.getTime()) / 60000, lead: remOf(t), kind: isTS(t) ? "Reminder" : "Task" })), ...scheduledNotificationCandidates(notifs).map((n) => ({ key: n.id + n.date, title: n.title, notes: "", at: n.t, mins: (new Date(n.date + "T00:00:00").getTime() + n.t * 60000 - clock.getTime()) / 60000, lead: 0, kind: "Notification" })), ...(off.Health ? [] : scheduledMedicationReminderCandidates(doses, freq, taken, wd, todayNow).map((m) => ({ key: m.id + todayNow, title: m.name + " " + m.dose, notes: m.meal, at: m.at, mins: m.at - nowMin, lead: 30, kind: "Medication" })))].find((a) => a.mins <= a.lead && a.mins >= -60 && !(snz[a.key] > nowMin) && !dis[a.key]);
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
  scheduledTaskReminderCandidates(tasks, done, skipped, off, remDef).forEach(({ task, lead }) => {
    addEvent(task.id + todayNow, task.title, task.cat === "Health" || /med|pill|vitamin|breakfast|lunch|dinner|meal/i.test(task.title) ? "Reminder" : "Task", task.notes, task.date, task.t - lead);
  });
  events.push(...scheduledNotificationReminderEvents(notifs, after, through));

  if (!off.Health) {
    const day = new Date(after);
    day.setHours(0, 0, 0, 0);
    const lastDay = new Date(through);
    lastDay.setHours(0, 0, 0, 0);
    for (; day <= lastDay; day.setDate(day.getDate() + 1)) {
      const date = isoOf(day);
      const weekday = (day.getDay() + 6) % 7;
      scheduledMedicationReminderCandidates(doses, freq, taken, weekday, date).forEach((medication) => {
        addEvent(medication.id + date, medication.name + " " + medication.dose, "Medication", medication.meal, date, medication.at - 30);
      });
    }
  }
  return events;
}, [tasks, notifs, done, skipped, off, remDef, doses, freq, taken, todayNow]);
const persistLastActive = useCallback((value) => {
  vaultStorage.writeKey(LAST_ACTIVE_KEY, String(value))
    .catch((error) => flash("Last-active time could not be saved: " + (error.message || "storage unavailable")));
}, [vaultStorage, flash]);
useEffect(() => {
  if (missedApplied.current) return;
  missedApplied.current = true;
  if (pageMissedReminders === null) {
    const through = Date.now();
    const after = readLastActive();
    const queued = readPendingMissed();
    const events = buildReminderEvents(after, through);
    const found = missedRemindersBetween(
      events,
      after,
      through,
      new Set(rawNotifLog.map((entry) => entry.key).filter(Boolean)),
    );
    const eventByKey = new Map(events.map((event) => [event.key, event]));
    const restoredQueue = queued.map((event) => {
      const currentEvent = eventByKey.get(event.key);
      const hydrated = { ...currentEvent, ...event };
      return {
        ...hydrated,
        title: hydrated.title || currentEvent?.title || "Missed reminder",
        kind: hydrated.kind || currentEvent?.kind || "Reminder",
        body: hydrated.body || currentEvent?.body || "",
      };
    });
    pageMissedReminders = [...restoredQueue, ...found].filter((event, index, reminders) =>
      reminders.findIndex((candidate) => candidate.key === event.key) === index);
    if (pageMissedReminders.length) {
      vaultStorage.writeKey(MISSED_PENDING_KEY, JSON.stringify(pageMissedReminders))
        .catch((error) => flash("Missed reminders could not be saved: " + (error.message || "storage unavailable")));
    }
    persistLastActive(through);
  }
  if (!pageMissedReminders.length) return;
  setMissedList(pageMissedReminders);
  setMissedOpen(true);
  pageMissedReminders.forEach((event) => { logSeen.current[event.key] = 1; });
  setNotifLog((entries) => {
    const newEntries = pageMissedReminders.map((event) => ({
      id: "missed-" + event.key, key: event.key, d: event.date, title: event.title,
      kind: event.kind, at: fmt(event.minutes), missed: true,
    }));
    return appendNotificationLogRows(entries, newEntries, rawNotifLog);
  });
}, [buildReminderEvents, rawNotifLog, setNotifLog, persistLastActive, vaultStorage]);
useEffect(() => {
  const markActive = () => {
    if (document.hidden) return;
    persistLastActive(Date.now());
  };
  const onPageHide = () => persistLastActive(Date.now());
  const interval = setInterval(markActive, 60000);
  document.addEventListener("visibilitychange", markActive);
  window.addEventListener("pagehide", onPageHide);
  return () => {
    clearInterval(interval);
    document.removeEventListener("visibilitychange", markActive);
    window.removeEventListener("pagehide", onPageHide);
  };
}, [persistLastActive]);
useEffect(() => {
  let cancelled = false;
  const native = isNative();
  const syncTriggers = async () => {
    if (native) {
      try {
        const now = Date.now();
        const events = toNativeEvents(
          buildReminderEvents(now, now + 7 * 24 * 60 * 60 * 1000),
          hideDetailsOnLockScreen,
          hideTaskNotesOnLockScreen,
        );
        const synced = await syncNativeReminders(events);
        if (!cancelled) {
          setTriggerStatus(synced ? "Native reminders scheduled." : "Enable native notifications to schedule reminders.");
        }
      } catch (error) {
        if (!cancelled) setTriggerStatus(`Native reminder scheduling failed: ${error.message || "unknown error"}.`);
      }
      return;
    }
    if (!("serviceWorker" in navigator)) {
      setTriggerSupported(false);
      setTriggerStatus("Service workers are unavailable in this browser.");
      return;
    }
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        setTriggerSupported(false);
        if (!cancelled) setTriggerStatus("No active service worker; reminders will be checked when the app opens.");
        return;
      }
      const supported = typeof window.TimestampTrigger === "function" &&
        typeof registration.showNotification === "function" &&
        typeof registration.getNotifications === "function";
      if (!supported) {
        setTriggerSupported(false);
        setTriggerStatus("This browser does not support Notification Triggers.");
        return;
      }
      if (!("Notification" in window)) {
        setTriggerSupported(false);
        setTriggerStatus("Browser notifications are unavailable.");
        return;
      }
      if (!notifOn || Notification.permission !== "granted") {
        setTriggerSupported(true);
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
        hideDetailsOnLockScreen,
        hideTaskNotesOnLockScreen,
      );
      setTriggerSupported(true);
      if (!cancelled) setTriggerStatus(`${result.scheduled} reminder triggers queued by this browser.`);
    } catch (error) {
      if (!cancelled) setTriggerStatus(`Trigger scheduling failed: ${error.message || "unknown error"}. In-app and next-open reminders remain available.`);
    }
  };
  const onVisibilityChange = () => {
    if (!document.hidden) syncTriggers();
  };
  syncTriggers();
  if (native) document.addEventListener("visibilitychange", onVisibilityChange);
  else navigator.serviceWorker?.addEventListener("controllerchange", syncTriggers);
  return () => {
    cancelled = true;
    if (native) document.removeEventListener("visibilitychange", onVisibilityChange);
    else navigator.serviceWorker?.removeEventListener("controllerchange", syncTriggers);
  };
}, [buildReminderEvents, hideDetailsOnLockScreen, hideTaskNotesOnLockScreen, notifOn, perm]);
useEffect(() => { if (alarm && autoRead) speak(readText(alarm)); }, [alarm && alarm.key, autoRead]);
useEffect(() => {
  if (!notifOn || !alarm || notifSeen.current[alarm.key] || !document.hidden || !("Notification" in window) || Notification.permission !== "granted") return;
  notifSeen.current[alarm.key] = 1;
  const content = reminderNotificationContent({
    kind: alarm.kind,
    title: "ZenSchedule \u00b7 " + alarm.kind,
    body: readText(alarm),
  }, hideDetailsOnLockScreen, hideTaskNotesOnLockScreen);
  const o = { body: content.body, tag: "zs-trigger:" + alarm.key, icon: "icon-192.png", requireInteraction: true, data: { when: Date.now() + (alarm.mins - alarm.lead) * 60000 } };
  const show = async () => {
    try {
      const registration = navigator.serviceWorker && navigator.serviceWorker.getRegistration ? await navigator.serviceWorker.getRegistration() : null;
      await showReminderNotification(registration, content.title, o, window.Notification);
    } catch (error) {
      flash("Couldn't show the reminder notification: " + (error.message || "unknown error"));
    }
  };
  show();
}, [alarm && alarm.key, clock.getMinutes(), hideDetailsOnLockScreen, hideTaskNotesOnLockScreen, notifOn]);
useEffect(() => { if (!alarm || logSeen.current[alarm.key]) return; logSeen.current[alarm.key] = 1; setNotifLog((rows) => appendNotificationLogRows(rows, [{ id: createDeviceScopedId(), key: alarm.key, d: todayNow, title: alarm.title, kind: alarm.kind, at: fmt(alarm.at) }], rawNotifLog)); }, [alarm && alarm.key, rawNotifLog, setNotifLog]);
const { exportCsv } = useDataExport({
  tasks, backlog, done, skipped, todayNow, nowMin, fmt, baseCur, isPaid, fRows,
  totInc, totExp, monthKey, net, budget, doses, DAYS, freq, taken, consultState,
  taskStatus, flash, setExp,
});
const QUICK = [["Take Vitamins", "HC"], ["Lunch", "PT"], ["Pay Bill", "FI"], ["Call Doctor", "HC"], ["Water Plants", "HM"], ["Workout", "FN"]];
const openShortcodeQuickAdd = () => setQuickAddCommandOpen(true);
const startQuickAddCommandVoice = (onTranscript) => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    flash("Voice input isn't supported in this browser. Try Chrome or Safari.");
    return;
  }
  const recognition = new SpeechRecognition();
  recognition.lang = navigator.language || "en-US";
  recognition.interimResults = false;
  recognition.continuous = false;
  recognition.onresult = (event) => {
    const transcript = Array.from(event.results).map((result) => result[0].transcript).join(" ").trim();
    if (transcript) onTranscript(transcript);
  };
  recognition.onerror = (event) => {
    flash(event.error === "not-allowed" || event.error === "service-not-allowed"
      ? "Voice input permission is blocked."
      : "Voice input didn't work. Please try again.");
  };
  try {
    recognition.start();
  } catch (error) {
    flash("Voice input couldn't start: " + error.message);
  }
};
const openActivityPicker = () => setAddActivityOpen(true);
const selectActivityCategory = (code) => {
  setAddActivityOpen(false);
  if (code === "PS") {
    setTab("shopping");
    setShoppingFocus((current) => current + 1);
    return;
  }
  if (code === "FI") {
    setTab("wallet");
    setWalletFocusAmount((current) => current + 1);
    return;
  }
  if (code === "HC") {
    setTab("health");
    return;
  }
  setMCode(code);
  setMTitle("");
  setMNotes("");
  setMMode("form");
  setManual(true);
};
const quickActivityDefaults = (code) => {
  const defaults = {
    PT: "Personal task",
    PS: "Grocery shopping",
    OT: "Work task",
    OM: "Team meeting",
    HC: "Take medication",
    FN: "Workout",
    HM: "Home task",
    FI: "Pay bill",
    MT: "Maintenance task",
    EN: "Movie night",
  };
  setAddActivityOpen(false);
  setMCode(code);
  setMTitle(defaults[code] || "");
  setMNotes("");
  setMMode("form");
  setManual(true);
};
const openQuickAddFromActivity = (text) => {
  setAddActivityOpen(false);
  setQuickAddSchedule(null);
  setQuickAddText(text);
  setQuickAddOpen(true);
};
const saveShortcodeQuickAdd = (parsed) => {
  create({
    id: parsed.id,
    code: parsed.code,
    title: parsed.title,
    notes: parsed.notes,
    date: parsed.date,
    time: parsed.time,
    pri: parsed.priority,
    extra: { dur: parsed.duration },
  });
  setQuickAddCommandOpen(false);
};
const anySheetOpen = Boolean(locked || navO || quickAddOpen || quickAddCommandOpen || addActivityOpen || cal || secs || ed || deleteChoice || consult || manual || dOpen || medSheet || emgO || vitO || histO || chkO || missedOpen || notifO || priSheet || hgO || micHelp || vp);
const ios = plat === "ios";
const frame = !REAL;
useLayoutEffect(() => {
  document.documentElement.style.setProperty("--app-width", frame ? "min(100vw, 390px)" : "100vw");
}, [frame]);
const topBar = { background: C.bg, zIndex: 25, borderBottom: ios ? "0.5px solid var(--hair)" : "none", boxShadow: ios ? "none" : "0 2px 6px rgba(0,0,0,.55)" };
const navBar = { zIndex: 25, height: "calc(var(--nh) + var(--sab))", borderTop: ios ? "0.5px solid var(--hair)" : "none", boxShadow: ios ? "none" : "0 -2px 8px rgba(0,0,0,.5)" };
const vars = { "--sb": frame ? (ios ? "54px" : "30px") : "env(safe-area-inset-top, 0px)", "--hh": "52px", "--nh": ios ? "50px" : "64px", "--sab": frame ? (ios ? "24px" : "14px") : "env(safe-area-inset-bottom, 0px)", "--top": "calc(var(--sb) + var(--hh))" };
const rootStyle = frame ? { ...vars, width: "var(--app-width)", height: 784, background: C.bg, borderRadius: ios ? 48 : 30, border: (ios ? 8 : 6) + "px solid var(--frame)" } : { ...vars, position: "fixed", inset: 0, background: C.bg };
const navs = [["agenda", "Today", CalendarClock], ["calendar", "Calendar", CalendarDays], ["health", "Health", HeartPulse], ["me", "Me", User]];
const hh = String(clock.getHours()).padStart(2, "0") + ":" + String(clock.getMinutes()).padStart(2, "0");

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
const ReportsView = <ReportsViewComponent data={{ C, PRI_COL, adh, baseCur, done, fmt, fm, isoToFmt, monthCounts, monthKey, net, nowMin, repCats, repF, repRows, skipped, taskStatus, todayNow, totExp, totInc }} actions={{ setRepF, openHistory: () => setHistO(true), openVitals: () => setVitO(true), shareToday, exportCsv }} lockedContent={!hasReportAccess ? unlockPanel("reports") : null} />;
const SettingsView = (
  <SettingsViewComponent
    expandProfileSection={settingsProfileFocus}
    data={{ C, CURS, DEFAULT_WH, REM_DEF, REM_OPTS, autoRead, autoLockMinutes: vault.autoLockMinutes, baseCur, bioAvail, bioOn, effSpan, effWH, emg, fmt, fontSize, hideDetailsOnLockScreen, hideTaskNotesOnLockScreen, hm, isOverridden, lockRemain, native: isNative(), nativePermission, notifOn, padBusy, padErr, padShake, padVal, perm, pin, profile, remDef, repLock, restE, restS, secLen, setLock, setup, triggerStatus, triggerSupported, vaultActive: vault.active, workHrs }}
    actions={{ backupJson, changeVaultPassphrase: vault.changePassphrase, chooseMode, clearAll, disableDeviceEncryption, enableDeviceEncryption, openNativeSettings, p2, padPress, removePin, resetPad, restoreJson, setAutoLockMinutes: vault.setAutoLockMinutes, setAutoRead, setBaseCur, setBrowserNotifications, setEmgO, setFontSize, setHideDetailsOnLockScreen, setHideTaskNotesOnLockScreen, setIsOverridden, setMCur, setNotifO, setPadVal, setProfile, setRemDef, setRepLock, setRestE, setRestS, setSetLock, setSetup, setWorkHrs, setWhPart, setupDone, testNotif }}
    lockedContent={!hasSettingsAccess ? unlockPanel("settings") : null}
  />
);
const openProfileSettings = () => {
  setSettingsProfileFocus(true);
  setTab("settings");
};
const Agenda = (
  <AgendaView
    data={{ C, agendaDates, backlog, dDone, dOverdue, dPct, dSkipped, dTot, done, extras, finAllPend, finTotal, fmt, isoToFmt, openB, priBadge, selDate, shown, todayNow, vBacklog, drawer }}
    actions={{ addDays, openDeleteChoice, openEd, schedule, carryTaskToToday, skipTask, setDrawer, setOpenB, toggleDone, setSortPri, sortPri, ChevronDown, ChevronUp, Check, fm }}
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
    data={{ C, CREDIT_LIMIT, areaList, areaTiles, baseCur, bPct, budget, budEdit, cPct, compact, cpAmt, credUsed, done, fRows, fm, isLocked, ledger, net, nowMin, off, priBadge, q, selArea, shoppingRows, skipped, todayNow, totExp, totInc, txf, fmt }}
    actions={{ CalendarClock, Check, Pencil, addTx, carryTaskToToday, completeTask, openDeleteChoice, openEd, payCredit, setArea, setBudget, setBudEdit, setCompact, setCpAmt, setLedger, setSecs, setTxf, skipTask, startSnack, toggleDone }}
  />
);
const autoFitOptions = {
  workHoursStart: fmt(effWH.start),
  workHoursEnd: fmt(effWH.end),
  fixedTasks: tasks
    .filter((task) => task.date === todayNow && task.t != null && task.flex !== true && !done[task.id] && !skipped[task.id])
    .map((task) => {
      const start = Math.floor(new Date(`${todayNow}T00:00:00`).getTime() / 1000) + task.t * 60;
      return { is_fixed_time: 1, start_epoch: start, end_epoch: start + (Number(task.dur) || 30) * 60 };
    }),
  medEvents: (selDate === todayNow ? todayDoses : []).map((medication) => ({
    epoch: Math.floor(new Date(`${todayNow}T00:00:00`).getTime() / 1000) + medication.at * 60,
  })),
};
const autoScheduleQuickAdd = (date, duration) => {
  const fixedTasks = tasks
    .filter((task) => task.date === date && task.t != null && task.flex !== true && !done[task.id] && !skipped[task.id])
    .map((task) => {
      const start = Math.floor(new Date(`${date}T00:00:00`).getTime() / 1000) + task.t * 60;
      return { is_fixed_time: 1, start_epoch: start, end_epoch: start + (Number(task.dur) || 30) * 60 };
    });
  const medEvents = date === todayNow
    ? todayDoses.map((medication) => ({
      epoch: Math.floor(new Date(`${date}T00:00:00`).getTime() / 1000) + medication.at * 60,
    }))
    : [];
  const slot = findFirstAvailableSlot(duration, date, { ...autoFitOptions, fixedTasks, medEvents });
  if (!slot) {
    flash("No work-hour opening fits this task.");
    return null;
  }
  const start = new Date(slot.start_epoch * 1000);
  return { date, time: start.getHours() * 60 + start.getMinutes() };
};
const todayFreeSlots = effWH.end > effWH.start
  ? getFreeSlots(todayNow, autoFitOptions).filter((slot) => slot.duration_seconds >= 30 * 60).map((slot) => {
    const start = new Date(slot.start_epoch * 1000);
    return { ...slot, startMinute: start.getHours() * 60 + start.getMinutes() };
  })
  : [];
const todayTimelineTasks = tasks
  .filter((task) => task.date === todayNow && !off[task.cat])
  .map((task) => ({ ...task, isDone: !!done[task.id], isSkipped: !!skipped[task.id] }))
  .sort((left, right) => (left.t ?? 1500) - (right.t ?? 1500));
const todayTimelineMeds = (selDate === todayNow ? todayDoses : []).map((medication) => ({
  ...medication,
  mealRelation: medication.relation === "INDEPENDENT"
    ? "Independent"
    : medication.off < 0 ? `Before ${medication.meal}` : medication.off > 0 ? `After ${medication.meal}` : `With ${medication.meal}`,
  taken: !!taken[`${medication.id}|${todayNow}`],
  skipped: !!skippedDoses[`${medication.id}|${todayNow}`],
}));
const openQuickAddAt = (date, minute) => {
  setQuickAddSchedule({ date, time: minute });
  setQuickAddText("");
  setQuickAddOpen(true);
};
const saveQuickAdd = ({ text, parsed, details }) => {
  const medicationToken = parsed.tokens.medication;
  if (medicationToken) {
    const mealSlot = parsed.tokens.meal?.meal_slot || "BREAKFAST";
    const meal = MEAL_LABELS[mealSlot] || "Breakfast";
    const relation = parsed.tokens.meal?.meal_relation || "WITH_MEAL";
    const frequency = Math.min(7, Math.max(1, Number(details.frequency) || 7));
    const days = Array.from({ length: 7 }, (_, index) => index < frequency ? 1 : 0);
    openMedForm();
    setMedForm({
      name: medicationToken.medicine_name,
      dose: medicationToken.dose_amount,
      meal,
      off: relation === "BEFORE_MEAL" ? "-30" : relation === "AFTER_MEAL" ? "30" : "0",
      days,
      total: String(Math.max(0, Number(details.pillsLeft) || 0)),
      day: "0",
      fasting: relation === "BEFORE_MEAL",
    });
    setQuickAddOpen(false);
    setQuickAddText("");
    return;
  }

  const slot = parsed.tokens.meal && mealRoutines.find((item) => item.meal_slot === parsed.tokens.meal.meal_slot);
  const relation = parsed.tokens.meal?.meal_relation;
  const mealMinute = slot
    ? clockMinutes(slot.base_time) + (relation === "BEFORE_MEAL" ? -slot.default_offset_mins : relation === "AFTER_MEAL" ? slot.default_offset_mins : 0)
    : null;
  const targetDate = quickAddSchedule?.date || parsed.tokens.dateTime?.date || slot && todayNow || parsed.fallbackWindow?.date || todayNow;
  const targetTime = quickAddSchedule?.time ?? (parsed.tokens.dateTime
    ? parsed.tokens.dateTime.minutes
    : mealMinute != null
      ? mealMinute
      : parsed.fallbackWindow
        ? parsed.fallbackWindow.minutes
        : undefined);
  const duration = Number(details.duration) || parsed.tokens.duration?.minutes || 30;
  const contacts = [details.phone && `Phone: ${details.phone}`, details.email && `Email: ${details.email}`].filter(Boolean).join(" · ");
  const notes = contacts ? `Reminder contact: ${contacts}` : "";
  create({
    code: "PT",
    title: parsed.title || text.trim(),
    notes,
    date: targetDate,
    time: targetTime,
    extra: { dur: duration },
  });
  setQuickAddOpen(false);
  setQuickAddText("");
  setQuickAddSchedule(null);
};
const autoScheduleTask = (taskToSchedule) => {
  const nextTask = taskToSchedule?.id
    ? taskToSchedule
    : backlog.find((item) => !done[item.id] && !skipped[item.id]);
  const duration = Math.max(1, Number(nextTask?.dur) || 30);
  const slot = findFirstAvailableSlot(duration, todayNow, autoFitOptions);
  if (!slot) {
    flash("No work-hour opening fits this task.");
    return;
  }
  const start = new Date(slot.start_epoch * 1000);
  const minute = start.getHours() * 60 + start.getMinutes();
  if (nextTask) {
    const scheduled = { ...nextTask, date: todayNow, t: minute, dur: duration, flex: true };
    if (moveTaskBetween(nextTask.id, "extras", scheduled)) {
      flash(`Auto-scheduled ${nextTask.title} at ${fmt(minute)}.`);
      return;
    }
  }
  openQuickAddAt(todayNow, minute);
};
const saveMealRoutine = (slot, baseTime, offset) => {
  const mealSlot = String(slot).toUpperCase();
  const updatedAt = Date.now();
  setMealRoutines((current) => current.map((meal) => meal.meal_slot === mealSlot
    ? { ...meal, base_time: baseTime, default_offset_mins: offset, updated_at: updatedAt }
    : meal));
  setMedications((current) => current.map((medicine) => {
    if (medicine.meal.toUpperCase() !== mealSlot) return medicine;
    const direction = medicine.off < 0 ? -1 : medicine.off > 0 ? 1 : 0;
    return { ...medicine, off: direction * offset, updatedAt };
  }));
  setShift(0);
  void cascadeMealRoutineUpdate(mealSlot, baseTime, offset).catch((error) => {
    console.error("Meal routine persistence failed", error);
    flash("Meal routine could not be saved: " + error.message);
  });
  return true;
};
const saveQuickMedication = (medicine) => {
  const slot = String(medicine.mealSlot || "BREAKFAST").toUpperCase();
  const routine = mealRoutines.find((meal) => meal.meal_slot === slot);
  const meal = MEAL_LABELS[slot] || "Breakfast";
  const defaultOffset = Number(routine?.default_offset_mins) || 0;
  const relation = medicine.relation || "WITH_MEAL";
  const direction = relation === "BEFORE_MEAL" ? -1 : relation === "AFTER_MEAL" ? 1 : 0;
  const off = direction * defaultOffset;
  const calculatedTime = fmt(clockMinutes(routine?.base_time || "08:00") + off);
  return createQuickMedication({
    ...medicine,
    meal,
    off,
    calculatedTime,
  });
};
const onTakeMedication = async (medication) => {
  try {
    const result = await takeMedicationDose(medication, todayNow);
    if (result.refillTaskId) {
      create({
        code: "HC",
        title: `Refill ${medication.name} (${result.remaining} doses remaining)`,
        extra: { id: result.refillTaskId },
      });
    }
    showCompletionToast({
      type: "dose",
      id: result.logId,
      medicationId: medication.id,
      date: todayNow,
      title: medication.name,
    });
  } catch (error) {
    flash("Medication dose could not be saved: " + error.message);
  }
};
const onSkipMedication = async (medication) => {
  try {
    await skipMedicationDose(medication, todayNow);
    flash(`${medication.name} dose skipped.`);
  } catch (error) {
    flash("Medication skip could not be saved: " + error.message);
  }
};
const saveWalletEntry = async (payload) => {
  if (!payload || typeof payload !== "object") {
    flash("Payment details are missing. Please try again.");
    return false;
  }
  const title = String(payload.title || "").trim();
  const amount = Number(payload.amount);
  const type = payload.flow_type;
  const hasDueEpoch = payload.due_epoch != null && payload.due_epoch !== "";
  const suppliedEpoch = Number(payload.due_epoch);
  const dueEpoch = Number.isSafeInteger(suppliedEpoch) && suppliedEpoch > 0 ? suppliedEpoch : null;
  const remindDaysEarly = Number(payload.remind_days_early) > 0 ? 3 : 0;
  if (!title || !Number.isFinite(amount) || amount <= 0) {
    flash("Enter a title and an amount greater than zero.");
    return false;
  }
  if (!["INCOME", "EXPENSE", "CREDIT_PAYMENT", "BILL"].includes(type)) {
    flash("Choose a valid payment type.");
    return false;
  }
  const requiresDueDate = ["BILL", "CREDIT_PAYMENT"].includes(type) || remindDaysEarly > 0;
  if ((requiresDueDate && !dueEpoch) || (hasDueEpoch && !dueEpoch)) {
    flash("Choose a valid due date for this entry.");
    return false;
  }
  const id = createUuid();
  const paid = type === "INCOME" || type === "EXPENSE";
  const entry = {
    id,
    title,
    amount,
    flow_type: type,
    due_epoch: dueEpoch,
    remind_days_early: remindDaysEarly,
    is_paid: paid ? 1 : 0,
    is_archived: 0,
    updated_at: Date.now(),
  };
  setLedger((previous) => [entry, ...previous]);
  try {
    await insertRow("financial_ledger", "id", entry);
  } catch (error) {
    console.error("Could not persist wallet ledger entry", error);
    setLedger((previous) => previous.filter((row) => row.id !== id));
    flash("Payment could not be saved: " + error.message);
    throw error;
  }
  if (remindDaysEarly > 0 && dueEpoch) {
    const dueDate = isoOf(new Date(dueEpoch * 1000));
    const reminder = remindBill({ id, title, dueDate, remindDaysEarly }, { announce: false });
    if (reminder.error) flash(`Saved ${title}, but the reminder could not be scheduled: ${reminder.error}`);
  }
  const savedLabel = {
    INCOME: "Income",
    EXPENSE: "Expense",
    BILL: "Bill",
    CREDIT_PAYMENT: "Card Payment",
  }[type] || "Entry";
  flash(`Saved ${savedLabel}: ${title}`);
  return true;
};
const undoBillPaid = async (id, paidBill = ledger.find((row) => row.id === id)) => {
  const bill = paidBill;
  if (!bill || !walletEntryIsPaid(bill)) return;
  const flowType = bill.flow_type || bill.flowType;
  const paidCredit = flowType === "CREDIT_PAYMENT" ? Number(bill.amount ?? bill.amt) || 0 : 0;
  const updatedAt = Date.now();
  setLedger((rows) => rows.map((row) => row.id === id
    ? { ...row, paid: false, is_paid: 0, paid_at: null, updated_at: updatedAt }
    : row));
  if (paidCredit) setCreditPaid((value) => Math.max(0, value - paidCredit));
  try {
    await updateRow("financial_ledger", "id", id, { is_paid: 0, paid_at: null, updated_at: updatedAt });
  } catch (error) {
    console.error("Could not undo wallet bill payment", error);
    setLedger((rows) => rows.map((row) => row.id === id ? bill : row));
    if (paidCredit) setCreditPaid((value) => value + paidCredit);
    flash(`Payment could not be restored: ${error.message}`);
  }
};
const markBillPaid = async (id) => {
  const bill = ledger.find((row) => row.id === id);
  if (!bill) {
    flash("Bill was not found.");
    return;
  }
  const title = bill.title || bill.name;
  const flowType = bill.flow_type || bill.flowType;
  const paidCredit = flowType === "CREDIT_PAYMENT" ? Number(bill.amount ?? bill.amt) || 0 : 0;
  const paidAt = Date.now();
  setLedger((rows) => rows.map((row) => row.id === id
    ? { ...row, paid: true, is_paid: 1, paid_at: paidAt, updated_at: paidAt }
    : row));
  if (paidCredit) setCreditPaid((value) => value + paidCredit);
  try {
    await updateRow("financial_ledger", "id", id, { is_paid: 1, paid_at: paidAt, updated_at: paidAt });
  } catch (error) {
    console.error("Could not mark wallet bill paid", error);
    setLedger((rows) => rows.map((row) => row.id === id ? bill : row));
    if (paidCredit) setCreditPaid((value) => Math.max(0, value - paidCredit));
    flash("Bill could not be updated: " + error.message);
    return;
  }
  startSnack(`Marked “${title}” as paid`, () => undoBillPaid(id, {
    ...bill,
    paid: true,
    is_paid: 1,
    paid_at: paidAt,
    updated_at: paidAt,
  }));
};
const deleteWalletLedgerEntry = async (id) => {
 const entry = ledger.find((row) => row.id === id);
 if (!entry) {
   flash("Transaction was not found.");
   return;
 }
 const flowType = entry.flow_type || entry.flowType || entry.type
   || (entry.inc ? "INCOME" : entry.credit ? "CREDIT_PAYMENT" : "EXPENSE");
 const wasPaidCreditPayment = flowType === "CREDIT_PAYMENT" && walletEntryIsPaid(entry);
 const amount = Number(entry.amount ?? entry.amt) || 0;
 const persistedEntry = {
   id: entry.id,
   title: entry.title || entry.name || "Entry",
   amount,
   flow_type: flowType,
   due_epoch: Number(entry.due_epoch) > 0
     ? Number(entry.due_epoch)
     : entry.dueDate ? isoDateToEpoch(entry.dueDate) : null,
   remind_days_early: Number(entry.remind_days_early ?? entry.remindDaysEarly) || 0,
   is_paid: entry.is_paid != null ? Number(entry.is_paid) : walletEntryIsPaid(entry) ? 1 : 0,
   is_archived: 0,
   updated_at: Date.now(),
 };
 setLedger((previous) => previous.filter((item) => item.id !== id));
 if (wasPaidCreditPayment) setCreditPaid((value) => Math.max(0, value - amount));
 try {
   await deleteRow("financial_ledger", "id", id);
 } catch (error) {
   console.error("Could not delete wallet ledger entry", error);
   setLedger((previous) => [entry, ...previous]);
   if (wasPaidCreditPayment) setCreditPaid((value) => value + amount);
   flash("Transaction could not be deleted: " + error.message);
   return;
 }
 startSnack(`Deleted “${persistedEntry.title}”`, () => {
   const restoredEntry = { ...persistedEntry, updated_at: Date.now() };
   insertRow("financial_ledger", "id", restoredEntry)
     .then(() => {
       setLedger((previous) => [entry, ...previous]);
       if (wasPaidCreditPayment) setCreditPaid((value) => value + amount);
     })
     .catch((error) => {
       console.error("Could not restore wallet ledger entry", error);
       flash("Transaction could not be restored: " + error.message);
     });
 });
};
const toggleBillReminder = async (bill) => {
  const title = bill.title || bill.name;
  const billId = bill.id;
  const currentDays = Number(bill.remindDaysEarly ?? bill.remind_days_early) || 0;
  const nextDays = currentDays ? 0 : 3;
  const reminderTitle = `Bill due: ${title}`;
  const previousNotifications = notifs.filter((notification) => (
    notification.sourceId === billId || (!notification.sourceId && notification.title === reminderTitle)
  ));
  const updatedAt = Date.now();
  const updateReminderInState = (days, updated) => setLedger((rows) => rows.map((row) => row.id === billId
    ? { ...row, remindDaysEarly: days, remind_days_early: days, updated_at: updated }
    : row));

  updateReminderInState(nextDays, updatedAt);
  let scheduledReminder = null;
  if (nextDays) {
    scheduledReminder = remindBill({ ...bill, id: billId, title, remindDaysEarly: nextDays }, { announce: false });
    if (scheduledReminder.error) {
      updateReminderInState(currentDays, Date.now());
      flash(scheduledReminder.error);
      return;
    }
  } else {
    setNotifs((rows) => rows.filter((notification) => notification.sourceId
      ? notification.sourceId !== billId
      : notification.title !== reminderTitle));
  }
  try {
    await updateRow("financial_ledger", "id", billId, { remind_days_early: nextDays, updated_at: updatedAt });
  } catch (error) {
    console.error("Could not update wallet bill reminder", error);
    updateReminderInState(currentDays, Date.now());
    if (nextDays) {
      setNotifs((rows) => rows.filter((notification) => notification.sourceId !== billId));
    } else {
      setNotifs((rows) => [...rows, ...previousNotifications.filter((item) => !rows.some((row) => row.id === item.id))]);
    }
    flash("Bill reminder could not be updated: " + error.message);
    return;
  }
  if (nextDays) {
    const dateLabel = new Date(`${scheduledReminder.date}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    flash(`Reminder set for "${title}" on ${dateLabel}`);
  } else {
    flash(`Reminder removed for "${title}"`);
  }
};
const remindBill = (bill, { announce = true } = {}) => {
  const dueDate = bill.dueDate || (bill.due_epoch ? isoOf(new Date(Number(bill.due_epoch) * 1000)) : "") || todayNow;
  const reminder = new Date(`${dueDate}T09:00:00`);
  reminder.setDate(reminder.getDate() - (Number(bill.remindDaysEarly) || 0));
  if (reminder.getTime() <= Date.now()) reminder.setTime(Date.now() + 5 * 60 * 1000);
  const date = isoOf(reminder);
  const minutes = reminder.getHours() * 60 + reminder.getMinutes();
  const error = saveNotif(
    `Bill due: ${bill.title || bill.name}`,
    date,
    minutes,
    { sourceId: bill.id, sourceType: "financial_ledger" },
  );
  if (error) return { error };
  if (announce) flash("Bill reminder set.");
  return { date, minutes };
};
const addShoppingItem = async (item) => {
  const title = String(item.name || "").trim();
  if (!title || !isValidShoppingQty(item.qty)) {
    flash("Enter a shopping item and a quantity greater than zero.");
    return false;
  }
  const now = Date.now();
  const entry = {
    id: createDeviceScopedId("inv_"),
    item_name: title,
    category: ["Groceries", "Household", "Produce"].includes(item.category) ? item.category : "Groceries",
    current_quantity: Number(item.qty),
    pack_count: Number.isSafeInteger(item.packCount) && item.packCount > 0
      ? item.packCount
      : Math.max(1, Math.round(Number(item.qty))),
    reorder_threshold: 1,
    unit: item.unit || "unit",
    notes: String(item.notes || ""),
    status_tag: item.statusTag === "LOW_STOCK" ? "LOW_STOCK" : "IN_STOCK",
    is_purchased_today: 0,
    purchased_at: null,
    previous_status_tag: null,
    updated_at: now,
  };
  setInventoryRows((rows) => [entry, ...rows]);
  try {
    await insertRow("household_inventory", "id", entry);
    flash(`${title} added to shopping list.`);
    return true;
  } catch (error) {
    console.error("Could not save shopping item", error);
    setInventoryRows((rows) => rows.filter((row) => row.id !== entry.id));
    flash(`Shopping item could not be saved: ${error.message}`);
    return false;
  }
};
const undoShoppingPurchase = async (item) => {
  const paidRow = item;
  const previousStatus = item.previous_status_tag || item.previousStatusTag || "IN_STOCK";
  const updatedAt = Date.now();
  const restored = {
    is_purchased_today: 0,
    status_tag: previousStatus,
    purchased_at: null,
    previous_status_tag: null,
    updated_at: updatedAt,
  };
  setInventoryRows((rows) => rows.map((row) => row.id === item.id ? { ...row, ...restored } : row));
  try {
    await updateRow("household_inventory", "id", item.id, restored);
  } catch (error) {
    console.error("Could not undo shopping purchase", error);
    setInventoryRows((rows) => rows.map((row) => row.id === item.id ? paidRow : row));
    flash(`Shopping purchase could not be undone: ${error.message}`);
  }
};
const toggleShoppingItem = async (item) => {
  if (Number(item.is_purchased_today) === 1 || item.bought) {
    await undoShoppingPurchase(item);
    return;
  }
  const purchasedAt = Date.now();
  const previousStatus = item.status_tag || "IN_STOCK";
  const purchasedRow = {
    ...item,
    is_purchased_today: 1,
    status_tag: "IN_STOCK",
    purchased_at: purchasedAt,
    previous_status_tag: previousStatus,
    updated_at: purchasedAt,
  };
  setInventoryRows((rows) => rows.map((row) => row.id === item.id ? purchasedRow : row));
  startSnack("🛒 1 item marked purchased! Added to pantry inventory.", () => undoShoppingPurchase(purchasedRow));
  try {
    await updateRow("household_inventory", "id", item.id, {
      is_purchased_today: 1,
      status_tag: "IN_STOCK",
      purchased_at: purchasedAt,
      previous_status_tag: previousStatus,
      updated_at: purchasedAt,
    });
  } catch (error) {
    console.error("Could not mark shopping item purchased", error);
    setInventoryRows((rows) => rows.map((row) => row.id === item.id ? item : row));
    setSnack(null);
    flash(`Shopping item could not be updated: ${error.message}`);
    return;
  }
};
const deleteShoppingItemById = async (item) => {
  setInventoryRows((rows) => rows.filter((row) => row.id !== item.id));
  try {
    await deleteRow("household_inventory", "id", item.id);
  } catch (error) {
    console.error("Could not delete shopping item", error);
    setInventoryRows((rows) => rows.some((row) => row.id === item.id) ? rows : [item, ...rows]);
    flash(`Shopping item could not be deleted: ${error.message}`);
  }
};
const updateShoppingQuantity = async (item, quantity) => {
  if (!isValidShoppingQty(quantity)) return;
  const updatedAt = Date.now();
  const changes = {
    current_quantity: Number(quantity),
    pack_count: Math.max(1, Math.round(Number(quantity))),
    updated_at: updatedAt,
  };
  setInventoryRows((rows) => rows.map((row) => row.id === item.id ? { ...row, ...changes } : row));
  try {
    await updateRow("household_inventory", "id", item.id, changes);
  } catch (error) {
    console.error("Could not update shopping item quantity", error);
    setInventoryRows((rows) => rows.map((row) => row.id === item.id ? item : row));
    flash(`Shopping quantity could not be updated: ${error.message}`);
  }
};
const updateShoppingNote = async (item, value) => {
  const changes = { notes: String(value || "").trim(), updated_at: Date.now() };
  const previousNote = String(item.notes || "");
  setInventoryRows((rows) => rows.map((row) => row.id === item.id ? { ...row, ...changes } : row));
  try {
    await updateRow("household_inventory", "id", item.id, changes);
  } catch (error) {
    console.error("Could not update shopping item note", error);
    setInventoryRows((rows) => rows.map((row) => row.id === item.id
      ? { ...row, notes: previousNote, updated_at: item.updated_at }
      : row));
    flash(`Shopping note could not be updated: ${error.message}`);
  }
};
const saveCompletionPreference = async (policy) => {
  try {
    await writeCompletionPolicy(policy);
    setCompletionPolicy(policy);
    flash("Completion preference saved.");
  } catch (error) {
    flash("Completion preference could not be saved: " + error.message);
  }
};
const updateWorkingHours = (key, value) => {
  const minutes = parseTimeS(value);
  if (minutes == null) return;
  const next = { ...workHrs, [key]: minutes };
  if (next.end <= next.start) {
    flash("End time must be later than start time.");
    return;
  }
  setWorkHrs(next);
  setIsOverridden(true);
};
const mealRoutineCards = mealRoutines.map((meal) => ({
  slot: meal.meal_slot,
  label: MEAL_LABELS[meal.meal_slot] || meal.meal_slot,
  baseTime: meal.base_time,
  offset: meal.default_offset_mins,
  minutes: clockMinutes(meal.base_time),
}));
const todayWeekday = (new Date(`${todayNow}T00:00:00`).getDay() + 6) % 7;
const medicationCards = medications.map((medicine) => {
  const dose = doses.find((item) => item.id === medicine.id);
  const relation = medicine.relation === "INDEPENDENT"
    ? "Independent"
    : medicine.off < 0 ? "Before" : medicine.off > 0 ? "After" : "With";
  return {
    ...medicine,
    at: dose?.at ?? anchors[medicine.meal] ?? 480,
    calculatedTime: fmt(dose?.at ?? anchors[medicine.meal] ?? 480),
    mealRelation: `${relation} ${medicine.meal}`,
    pillsLeft: Math.max(0, Number(medicine.total) - Number(medicine.day)),
    refillThreshold: Number.isFinite(Number(medicine.refillThreshold)) ? Number(medicine.refillThreshold) : 5,
    dueToday: !!(freq[medicine.id] || medicine.days)[todayWeekday],
    taken: !!taken[`${medicine.id}|${todayNow}`],
    skipped: !!skippedDoses[`${medicine.id}|${todayNow}`],
  };
});
const todayScheduledMedications = medications.filter((medicine) => (freq[medicine.id] || medicine.days)[todayWeekday]);
const dailyMedicationProgress = {
  total: todayScheduledMedications.length,
  taken: todayScheduledMedications.filter((medicine) => taken[`${medicine.id}|${todayNow}`]).length,
  skipped: todayScheduledMedications.filter((medicine) => skippedDoses[`${medicine.id}|${todayNow}`]).length,
};
const walletState = calculateWalletState(ledger, creditOpen, creditPaid);
const shoppingItems = shoppingRows.map((row) => ({
  ...row,
  category: row.category || "Groceries",
  status_tag: row.status_tag || "IN_STOCK",
}));
const meWorkHours = { start: fmt(effWH.start), end: fmt(effWH.end) };
const iCloudStatus = iCloudSaved ? "Saved to iCloud" : "Local only";
const healthSyncStatus = plat === "ios"
  ? iCloudSaved ? "All local data saved to iCloud" : "Local only · Back up via iCloud"
  : connected ? "All local data saved to Google Drive" : "Local only · Back up via Google Drive";
const appDateLabel = new Date(`${todayNow}T00:00:00`).toLocaleDateString(undefined, {
  weekday: "long",
  month: "long",
  day: "numeric",
});
const syncPill = plat === "ios"
  ? iCloudStatus
  : dBusy ? "Syncing..." : connected ? "Saved to Drive" : "Offline";
const TodayScreen = (
  <Today
    data={{
      tasks: todayTimelineTasks,
      medications: todayTimelineMeds,
      backlog: backlog.filter((item) => !off[item.cat] && !done[item.id] && !skipped[item.id]),
      mealRoutines: mealRoutineCards,
      freeSlots: todayFreeSlots,
      syncState: syncPill,
    }}
    actions={{
      onQuickAdd: openShortcodeQuickAdd,
      onVoice: startQuickAddVoice,
      onTake: onTakeMedication,
      onSkip: onSkipMedication,
      onComplete: completeTask,
      onOpenTask: (task) => openEd(task, "edit"),
      onAutoSchedule: autoScheduleTask,
    }}
  />
);
const CalendarScreen = (
  <CalendarView
    data={{ date: todayNow, tasks }}
    actions={{
      formatTime: fmt,
      onSelectDate: setSelDate,
      onOpenTask: (task) => openEd(task, "edit"),
      onReschedule: (task) => openEd(task, "resched"),
    }}
  />
);
const MedsScreen = (
  <MedsHub
    data={{
      mealRoutines: mealRoutineCards,
      medications: medicationCards,
      adherence: adh,
      dailyProgress: dailyMedicationProgress,
      syncStatus: healthSyncStatus,
      theme,
    }}
    actions={{
      onSaveMeal: saveMealRoutine,
      onSaveQuickMedication: saveQuickMedication,
      onEditMedication: (medicine) => openMedForm(medications.find((item) => item.id === medicine.id)),
      onTake: onTakeMedication,
      onSkip: onSkipMedication,
    }}
  />
);
const WalletScreen = (
  <WalletView
    data={{
      baseCurrency: baseCur,
      cashBalance: walletState.cashBalance,
      netWorth: walletState.netWorth,
      creditDue: walletState.creditDue,
      bills: walletState.bills,
      recentTransactions: walletState.recentTransactions,
      today: todayNow,
      syncStatus: plat === "ios" ? iCloudStatus : dBusy ? "Syncing to Drive" : connected ? "Saved to Drive" : "Local only",
      theme,
      focusAmount: walletFocusAmount,
    }}
    actions={{
      onAdd: saveWalletEntry,
      onMarkBillPaid: markBillPaid,
      onUndoBillPaid: undoBillPaid,
      onToggleBillReminder: toggleBillReminder,
      onDeleteLedgerEntry: deleteWalletLedgerEntry,
      onSettings: () => setTab("settings"),
    }}
  />
);
const MeScreen = (
  <MeView
    data={{
      profile,
      completionPolicy,
      workHours: meWorkHours,
      plat,
      driveAutoSync: autoSync,
      driveStatus: syncPill,
    }}
    actions={{
      onHistory: () => setHistO(true),
      onSettings: () => setTab("settings"),
      onShopping: () => setTab("shopping"),
      onWallet: () => setTab("wallet"),
      onMeds: () => setTab("health"),
      onCalendar: () => setTab("calendar"),
      onReports: () => setTab("reports"),
      onCharts: () => setTab("charts"),
      onDriveToggle: toggleAuto,
      onDriveOpen: () => setDOpen(true),
      onPolicyChange: saveCompletionPreference,
      onWorkHoursChange: updateWorkingHours,
    }}
  />
);

return (
<div className={plat + (REAL ? "" : " min-h-screen flex flex-col items-center justify-center gap-3 p-4")} style={{ background: C.deep, color: C.t1, fontFamily: FONTS }}>
<style>{PCSS}</style>
{!REAL && <div className="flex rounded-full p-1 text-xs font-semibold" style={{ background: C.card }}>{[["ios", "iOS"], ["android", "Android"]].map(([p, l]) => <button key={p} onClick={() => setPlat(p)} className="rounded-full px-4 py-1.5" style={{ background: plat === p ? C.blue : "transparent", color: plat === p ? "#fff" : C.t2 }}>{l}</button>)}</div>}
<div
  className="zs relative overflow-hidden flex flex-col"
  style={rootStyle}
>
{needRefresh && <div className="absolute top-2 left-1/2 -translate-x-1/2 z-[80] flex items-center rounded-full" style={{ background: C.blue, color: "#fff" }}><button onClick={update} className="rounded-full px-4 py-2 text-xs font-semibold">Update available, tap to reload</button><button onClick={dismiss} aria-label="Dismiss update banner" className="rounded-full px-3 py-2 text-sm font-semibold">{"\u00d7"}</button></div>}
<div className="shrink-0" style={topBar}>
{frame ? <StatusBar plat={plat} time={hh} /> : <div style={{ height: "var(--sb)" }} />}
<header className="zs-app-header flex items-center justify-between gap-2 px-4" style={{ height: "var(--hh)" }}>
<div className="min-w-0 flex-1">
<h1 className="zs-app-brand min-w-0 overflow-hidden whitespace-nowrap" style={{ fontSize: "clamp(13px, 4vw, 16px)", fontWeight: 700 }}>{appDateLabel}</h1>
</div>
<div className="flex items-center gap-1 shrink-0">
<IconButton icon={theme === "light" ? Sun : Moon} label={"Theme: " + theme + ". Tap to change (Dark, Light, OLED Black)"} size={44} onClick={() => setTheme(theme === "dark" ? "light" : theme === "light" ? "oled" : "dark")} />
<span className="relative inline-flex">
<IconButton
  icon={Cloud}
  label={plat === "ios"
    ? `iCloud backup: ${iCloudStatus}`
    : connected ? "Google Drive Backup connected" : "Google Drive Backup"}
  size={44}
  onClick={() => setDOpen(true)}
/>
{(plat === "ios" ? iCloudSaved : connected) && <span aria-hidden="true" className="absolute top-1 right-1 w-2 h-2 rounded-full border-2" style={{ background: C.em, borderColor: C.bg }} />}
</span>
</div>
</header>
{tab === "areas" && <div className="px-4 pt-1">{areaControls}</div>}
</div>
<main
  className="flex-1 min-h-0 overflow-y-auto px-4 pt-3"
  style={{
    ...(tab === "settings" ? { paddingInline: 12, paddingTop: 8 } : {}),
    paddingBottom: tab === "agenda"
      ? "calc(88px + 56px + env(safe-area-inset-bottom) + 24px)"
      : "calc(88px + env(safe-area-inset-bottom))",
  }}
>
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
{tab === "agenda" ? TodayScreen
  : tab === "calendar" ? CalendarScreen
    : tab === "health" ? MedsScreen
      : tab === "me" ? MeScreen
        : tab === "shopping" ? <ShoppingView data={{
          items: shoppingItems,
          theme,
          syncStatus: plat === "ios" ? iCloudStatus : connected ? "Saved to Drive" : "Local only",
          focusQuickAdd: shoppingFocus,
        }} actions={{
          onAdd: addShoppingItem,
          onToggle: toggleShoppingItem,
          onQuantity: updateShoppingQuantity,
          onDelete: deleteShoppingItemById,
          onToast: flash,
          onUpdateNote: updateShoppingNote,
        }} />
          : tab === "wallet" ? WalletScreen
            : tab === "dash" ? <DashboardView data={{ C, baseCur, dDone, dTot, dSkipped, dOverdue, net, fm, finAllPend, monthDone, monthSkipped, monthOverdue, effWH, isOverridden, wst, effSpan, hm, dashItems, fmt, priBadge, profile }} actions={{ openHabits: () => setHgO(true), openChecklist: () => setChkO(true), openProfileSettings }} />
              : tab === "charts" ? <ChartsViewComponent data={{ C, PAL, doneRate, budget, totExp, bestStreak, monthKey, pie, expBy, catBy, habits, todayNow, goals }} />
                : tab === "reports" ? ReportsView
                  : tab === "settings" ? SettingsView
                    : tab === "areas" ? Areas
                      : Agenda}
</main>
<nav className="glass absolute bottom-0 left-0 right-0 flex items-start px-2" style={navBar}>
{navs.slice(0, 2).map(([k, l, I]) => { const on = tab === k; return (
<button key={k} onClick={() => { if (k === "agenda") setSelDate(todayNow); setTab(k); }} className="flex-1 flex flex-col items-center gap-0.5 pt-2 font-medium" style={{ color: on ? C.blue : C.t3, fontSize: `calc(${ios ? 10 : 12}px * var(--fs-scale))` }}>
<span className="flex items-center justify-center" style={ios ? {} : { width: 56, height: 28, borderRadius: 14, background: on ? "var(--blue-tint)" : "transparent", color: on ? C.t1 : C.t3 }}><I size={ios ? 24 : 22} /></span>{l}
</button>
); })}
<button type="button" aria-label="Quick Add" onClick={openActivityPicker} className="relative -mt-5 flex flex-1 flex-col items-center gap-0.5 font-medium" style={{ color: C.blue, fontSize: `calc(${ios ? 10 : 12}px * var(--fs-scale))` }}>
  <span className="flex h-12 w-12 items-center justify-center rounded-full shadow-lg" style={{ background: C.blue, color: "#fff" }}><Plus size={24} /></span>
  <span>Quick Add</span>
</button>
{navs.slice(2).map(([k, l, I]) => { const on = tab === k; return (
<button key={k} onClick={() => { if (k === "agenda") setSelDate(todayNow); setTab(k); }} className="flex-1 flex flex-col items-center gap-0.5 pt-2 font-medium" style={{ color: on ? C.blue : C.t3, fontSize: `calc(${ios ? 10 : 12}px * var(--fs-scale))` }}>
<span className="flex items-center justify-center" style={ios ? {} : { width: 56, height: 28, borderRadius: 14, background: on ? "var(--blue-tint)" : "transparent", color: on ? C.t1 : C.t3 }}><I size={ios ? 24 : 22} /></span>{l}
</button>
); })}
</nav>
<QuickAddSheet
  open={quickAddOpen}
  text={quickAddText}
  setText={setQuickAddText}
  workHoursStart={fmt(effWH.start)}
  workHoursEnd={fmt(effWH.end)}
  onClose={() => { setQuickAddOpen(false); setQuickAddSchedule(null); }}
  onSave={saveQuickAdd}
  onVoice={startQuickAddVoice}
/>
<QuickAddCommandSheet
  open={quickAddCommandOpen}
  existingTasks={[...rawExtras, ...rawBacklog]}
  selectedDate={selDate}
  todayDate={todayNow}
  theme={theme}
  onClose={() => setQuickAddCommandOpen(false)}
  onSave={saveShortcodeQuickAdd}
  onAutoSchedule={autoScheduleQuickAdd}
  onVoice={startQuickAddCommandVoice}
/>
<AddActivitySheet
  open={addActivityOpen}
  theme={theme}
  onSelect={selectActivityCategory}
  onQuickDefaults={quickActivityDefaults}
  onQuickAddText={openQuickAddFromActivity}
  onVoice={startQuickAddCommandVoice}
  onClose={() => setAddActivityOpen(false)}
/>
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
<Sheet title="Show / hide sections" className="zs-sections-sheet" compact onClose={() => setSecs(false)}>
<p className="zs-sections-description">Choose which sections appear across the app.</p>
<div className="zs-sections-bulk-actions" role="group" aria-label="Section visibility actions">
  <button type="button" className="zs-sections-bulk-button" disabled={sectionVisibility.showAllDisabled} onClick={showAllSections}>Show all</button>
  <button type="button" className="zs-sections-bulk-button" disabled={sectionVisibility.hideAllDisabled} onClick={hideAllSections}>Hide all</button>
</div>
<div className="zs-sections-grid" role="group" aria-label="Task sections">
{secCats.map(([c, n]) => (
<button
  key={c}
  type="button"
  role="checkbox"
  aria-checked={!off[c]}
  aria-label={`${c} section, ${n} ${n === 1 ? "item" : "items"}`}
  onClick={() => updateSectionVisibility((currentOff) => toggleSection(currentOff, c))}
  className="zs-section-tile"
>
  <span className="zs-section-tile__surface">
    <span className={`zs-section-checkbox${off[c] ? "" : " is-checked"}`}>
      {!off[c] && <Check aria-hidden="true" size={12} strokeWidth={2.5} />}
    </span>
    <span className="zs-section-tile__name">{c}</span>
    <span className="zs-section-tile__count" aria-hidden="true">{n}</span>
  </span>
</button>
))}
</div>
</Sheet>
)}
<EditTaskSheet data={{ C, CATS, TASK_CATEGORIES, CODES, ed, edErrs, fmt, LIM, theme, todayNow }} actions={{ openDeleteChoice, saveEdit, setEd }} />
<DeleteSeriesSheet item={deleteChoice} onClose={() => setDeleteChoice(null)} onDelete={deleteTaskItems} />
{consult && (
<Sheet title={`${consult.name}: doctor consultation`} onClose={() => setConsult(null)}>
<p className="text-sm" style={{ color: C.t2 }}>Is a follow-up appointment needed?</p>
<div className="flex gap-2">{[["Yes", true], ["No", false]].map(([l, v]) => <button key={l} onClick={() => setCForm({ ...cForm, follow: v })} className="flex-1 rounded-xl py-2.5 text-sm font-semibold" style={{ background: cForm.follow === v ? C.blue : C.card }}>{l}</button>)}</div>
{consult.fasting && <textarea value={cForm.note} onChange={(e) => setCForm({ ...cForm, note: e.target.value })} rows={3} placeholder="Fasting lab note (optional)" className="w-full rounded-xl p-3 text-sm outline-none" style={{ background: C.card, color: C.t1 }} />}
<button disabled={cForm.follow === null} onClick={() => { saveConsultation(consult.id, cForm); setConsult(null); }} className="w-full rounded-xl py-3 text-sm font-semibold disabled:opacity-40" style={{ background: C.blue }}>Save consultation</button>
</Sheet>
)}
<TaskFormSheet
  data={{
    manual, C, CODES, TASK_CATEGORIES, cli, mMode, mBlocked, mSched, mHH, mMM, preview, selDate,
    cliErrs, mCode, mTitle, LIM, QUICK, listen, SHORTCUTS, recentTitles, mErrs, mKeys,
    mAlreadyDid, mNotes, mRem, mRemC, remLabel, remDef, grpOf, mDateS, dfmt, dfErr, mDate,
    badge, mPastWarning, mPri, PRI_COL, mHeavy,
    burnout, effWH, mTime, mHomeWarn, choreSug, mRep, mAmt, mCur, CURS, mRate, baseCur,
    mRepM, mPay, mCredit, mNum, toMin, isPastSchedule, choreRe,
  }}
  actions={{
    setManual, runCli, confirmManual, setMMode, setCli, cliRef2, fillCli,
    setMCode, setMTitle, expandShortcut, startVoice, applyTemplate, pickRecent, setMKeys,
    setMSched, setMAlreadyDid, setMRepM, setMRep, setMNotes, setMRem, setMRemC,
    setMDate, setMHH, setMMM,
    setMPri, setMHeavy, setMAmt, setMCur, setMRate, getRate,
    setMPay, setMCredit, press,
  }}
/><DriveBackupSheet
  plat={plat}
  open={dOpen}
  connected={connected}
  busy={dBusy}
  error={dErr}
  lastSyncedAt={driveLastSyncedAt}
  linked={linked}
  autoSync={autoSync}
  identityReady={identityReady}
  onSync={connectOrSync}
  onToggleAuto={toggleAuto}
  saved={snap.current}
  restoreJson={restoreJson}
  flash={flash}
  iCloudStatus={iCloudStatus}
  onICloudSaved={markICloudBackupSaved}
  onDisconnect={driveOff}
  onClose={closeDriveSheet}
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
  onEdit={editCheck}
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
    vaultStorage.removeKey(MISSED_PENDING_KEY)
      .catch((error) => flash("Missed reminders could not be dismissed: " + (error.message || "storage unavailable")));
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
          ["PLAN", [["agenda", "Today", CalendarClock], ["calendar", "Calendar", CalendarDays], ["health", "Meds", HeartPulse], ["me", "Me", User], ["shopping", "Shopping", ShoppingCart], ["wallet", "Finance", Wallet], ["areas", "Areas", LayoutGrid]]],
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
{hgO && <HabitsGoalsSheet
  data={{ baseCur, gAdd, gForm, habits, hName, goals, today: todayNow, formatAmount: fm, surplus }}
  actions={{
    addGoal, addHabit, allocateGoal: allocGoal, close: () => setHgO(false),
    removeGoal: (goal) => { setSurplus((value) => value + goal.saved); setGoals((items) => items.filter((item) => item.id !== goal.id)); },
    setGAdd, setGForm, setGoals, setHabits, setHName, setSurplus, startSnack, toggleHabit,
  }}
/>}
{micHelp && <MicrophoneHelpSheet onClose={() => setMicHelp(false)} onRetry={() => { setMicHelp(false); startVoice(); }} />}
{vp && <VoiceTaskConfirmSheet task={vp} codeNames={CODE_NAMES} fallbackDate={mDate} baseCurrency={baseCur} exchangeRate={mRate} setExchangeRate={setMRate} formatTime={fmt} onClose={() => setVp(null)} onEdit={() => setVp(null)} onSave={() => { setVp(null); confirmManual(); }} />}
{toast && !(plat === "ios" && toast.includes("Google Drive")) && (toast.endsWith(" · Google Drive") ? (
<div role="status" className="zs-alarm-banner absolute left-3 right-3 z-[60] rounded-xl px-3 py-2.5 text-sm" style={{ top: "calc(var(--sb) + 12px)", background: "var(--em)", color: "#fff" }}>
<span className="flex items-center justify-center gap-2"><CheckCircle2 aria-hidden="true" size={20} strokeWidth={1.75} />{toast}</span>
</div>
) : <div className="absolute left-4 right-4 z-40 rounded-xl px-3 py-2 text-sm text-center" style={{ background: C.em, color: "#fff", bottom: "calc(var(--nh) + var(--sab) + " + (undo ? 68 : 12) + "px)" }}>{toast}</div>)}
{undo && <div key={undo.k} role="status" className="absolute left-4 right-4 z-40 rounded-xl overflow-hidden" style={{ background: "#1F2937", color: "#fff", bottom: "calc(var(--nh) + var(--sab) + 12px)" }}><div className="flex min-h-12 items-center gap-1 px-2"><span className="min-w-0 flex-1 truncate px-1 text-sm">Marked done {"\u2022"} {undo.title}</span><button onClick={() => void finalizeCompletion("UNDO")} className="min-h-11 rounded-lg px-2 text-sm font-bold" style={{ color: "#7CC0FF" }}>Undo</button><button onClick={() => void finalizeCompletion("DELETE")} className="min-h-11 rounded-lg px-2 text-sm font-bold" style={{ color: "#FDA4AF" }}>Delete</button><button onClick={() => void finalizeCompletion("KEEP")} className="min-h-11 rounded-lg px-2 text-sm font-bold" style={{ color: "#86EFAC" }}>Keep</button></div><div className="h-1" style={{ background: "#7CC0FF", animation: "zsShrink 4s linear forwards" }} /></div>}
</div>
</div>
);
}


export default App;
