import { Card } from "../components/Card";
import { SegmentedControl } from "../components/SegmentedControl";
import { Toggle } from "../components/Toggle";
import { Button } from "../components/Button";
import { Badge } from "../components/Badge";
import { ArrowRight, BarChart3, CalendarClock, Clock3, Cloud, History, Settings, ShoppingCart, Utensils, Wallet } from "lucide-react";

const POLICY_OPTIONS = [
  { value: "PROMPT", label: "Ask me" },
  { value: "HARD_PURGE", label: "Delete" },
  { value: "ARCHIVE", label: "Save to History" },
];

export const MeView = ({ data, actions }) => {
  const { profile, completionPolicy, workHours, plat, driveAutoSync, driveStatus } = data;
  const { onHistory, onSettings, onShopping, onWallet, onMeds, onCalendar, onReports, onCharts, onDriveToggle, onDriveOpen, onPolicyChange, onWorkHoursChange } = actions;
  const shortcuts = [
    { label: "Shopping List", detail: "To Buy and Purchased Today", icon: ShoppingCart, action: onShopping },
    { label: "Wallet", detail: "Payments and upcoming bills", icon: Wallet, action: onWallet },
    { label: "Meal Times", detail: "Edit meal routines and medicines", icon: Utensils, action: onMeds },
    { label: "History", detail: "Completed tasks and past reminders", icon: History, action: onHistory },
    { label: "Reports", detail: "Your recent activity", icon: BarChart3, action: onReports },
    { label: "Progress", detail: "Trends and habits", icon: BarChart3, action: onCharts },
    { label: "Calendar", detail: "Week and month schedule", icon: CalendarClock, action: onCalendar },
  ];

  return (
    <div className="space-y-4 pb-4">
      <header>
        <h2 className="text-xl font-bold">Me</h2>
        <p className="mt-1 text-xs" style={{ color: "var(--t2)" }}>{profile.name || "Your personal space"}</p>
      </header>
      <div className="grid grid-cols-2 gap-2">
        {shortcuts.map(({ label, detail, icon: Icon, action }) => (
          <button type="button" key={label} onClick={action} className="min-h-20 rounded-2xl border p-3 text-left" style={{ borderColor: "var(--line)", background: "var(--card)" }}>
            <span className="flex items-center justify-between">
              <Icon size={18} style={{ color: "var(--blue)" }} aria-hidden="true" />
              <ArrowRight size={15} style={{ color: "var(--t3)" }} aria-hidden="true" />
            </span>
            <span className="mt-2 block text-sm font-semibold">{label}</span>
            <span className="mt-0.5 block text-[11px]" style={{ color: "var(--t2)" }}>{detail}</span>
          </button>
        ))}
      </div>
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cloud size={18} style={{ color: "var(--blue)" }} aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">{plat === "ios" ? "iCloud Backup" : "Google Drive Backup"}</p>
              <p className="text-xs" style={{ color: "var(--t2)" }}>{driveStatus}</p>
            </div>
          </div>
          {plat !== "ios" && (
            <Badge tone={driveAutoSync ? "success" : "neutral"}>{driveAutoSync ? "On" : "Off"}</Badge>
          )}
        </div>
        {plat !== "ios" && (
          <Toggle checked={driveAutoSync} onChange={onDriveToggle} label="Automatic backup" />
        )}
        <Button variant="secondary" className="w-full min-h-11" onClick={onDriveOpen}>
          {plat === "ios" ? "iCloud backup settings" : "Backup settings"}
        </Button>
      </Card>
      <Card className="space-y-3">
        <div className="flex items-center gap-2">
          <Clock3 size={18} style={{ color: "var(--blue)" }} aria-hidden="true" />
          <h3 className="text-sm font-semibold">Working Hours</h3>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {[
            ["Start", "start", workHours.start],
            ["End", "end", workHours.end],
          ].map(([label, key, value]) => (
            <label key={key} className="block space-y-1 text-xs" style={{ color: "var(--t2)" }}>
              {label}
              <input type="time" value={value} onChange={(event) => onWorkHoursChange(key, event.target.value)} className="h-11 w-full rounded-xl border px-3 text-sm" style={{ borderColor: "var(--line)", background: "var(--card)", color: "var(--t1)" }} />
            </label>
          ))}
        </div>
      </Card>
      <Card className="space-y-3">
        <div className="flex items-center gap-2">
          <Settings size={18} style={{ color: "var(--blue)" }} aria-hidden="true" />
          <h3 className="text-sm font-semibold">Completion preference</h3>
        </div>
        <SegmentedControl options={POLICY_OPTIONS} value={completionPolicy} onChange={onPolicyChange} height={44} wrap />
        <p className="text-xs" style={{ color: "var(--t2)" }}>Choose what happens after the completion options time out.</p>
      </Card>
      <Button variant="secondary" className="w-full min-h-11" onClick={onSettings}>More settings</Button>
    </div>
  );
};
