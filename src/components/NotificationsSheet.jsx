import { Empty } from "./Empty";
import { Err } from "./Err";
import { Sheet } from "./Sheet";

export const NotificationsSheet = ({ data, actions }) => {
  const { cmdIn, cmdLog, date, dateValid, formatDate, formatTime, notifications, permission, testResult, time, timeValid, title, tried } = data;
  const { close, deleteNotification, onTitleChange, onDateChange, onTimeChange, onRunCommand, onCommandChange, onRequestPermission, onSaveNotification, onTestNotification } = actions;

  return (
    <Sheet title="Notifications & Commands" onClose={close}>
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--blue)" }}>Permission &amp; test</p>
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm">Device permission</span>
          <b className="text-sm" style={{ color: permission === "granted" ? "var(--em)" : permission === "denied" ? "var(--red)" : "var(--am)" }}>
            {permission === "granted" ? "Allowed \u2713" : permission === "denied" ? "Blocked \u2717" : permission === "unsupported" ? "Not supported" : "Not asked yet"}
          </b>
        </div>
        {permission === "denied" && <p className="text-xs" style={{ color: "var(--t2)" }}>Blocked. Tap the lock icon next to the web address, open Site settings, set Notifications to Allow, then reload.</p>}
        <div className="grid grid-cols-2 gap-2">
          {permission !== "granted" && permission !== "unsupported" && <button onClick={onRequestPermission} className="rounded-xl py-2.5 text-sm font-semibold" style={{ background: "var(--card)", color: "var(--t1)" }}>Allow notifications</button>}
          <button onClick={onTestNotification} className="rounded-xl px-3 py-2.5 text-sm font-semibold" style={{ background: "var(--blue)", color: "#fff" }}>{"\ud83d\udd14"} Test notification</button>
        </div>
        {testResult && <p className="text-xs rounded-lg px-3 py-2" style={{ background: testResult.ok ? "#10B98122" : "#EF444422", color: testResult.ok ? "var(--em)" : "var(--red)" }}>{testResult.msg}</p>}
      </div>
      <div className="space-y-2 pt-4 border-t" style={{ borderColor: "var(--line)" }}>
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--blue)" }}>Schedule a notification</p>
        <label className="text-xs block" style={{ color: "var(--t2)" }}>Title *<input value={title} maxLength={40} onChange={(event) => onTitleChange(event.target.value)} placeholder="e.g. Pay electricity bill" aria-label="Notification title" className="w-full rounded-xl px-3 py-2.5 text-sm mt-1 outline-none" style={{ background: "var(--card)", color: "var(--t1)" }} /></label>
        {tried && !title.trim() && <Err m="Title is required" />}
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs block" style={{ color: "var(--t2)" }}>Date * (DD/MM/YYYY)<input inputMode="numeric" maxLength={10} value={date} onChange={(event) => onDateChange(event.target.value)} placeholder="25/10/2026" aria-label="Date" className="w-full rounded-xl px-3 py-2.5 text-sm mt-1 outline-none tabular-nums" style={{ background: "var(--card)", color: "var(--t1)" }} /></label>
          <label className="text-xs block" style={{ color: "var(--t2)" }}>Time * (HH:mm, 24h)<input inputMode="numeric" maxLength={5} value={time} onChange={(event) => onTimeChange(event.target.value)} placeholder="14:30" aria-label="Time" className="w-full rounded-xl px-3 py-2.5 text-sm mt-1 outline-none tabular-nums" style={{ background: "var(--card)", color: "var(--t1)" }} /></label>
        </div>
        {tried && !dateValid && <Err m="Date must be in DD/MM/YYYY format" />}
        {tried && !timeValid && <Err m="Time must be in 24-hour HH:mm format" />}
        <button onClick={onSaveNotification} className="w-full rounded-xl py-3 text-sm font-semibold" style={{ background: "var(--blue)", color: "#fff" }}>Save notification</button>
      </div>
      <div className="space-y-2 pt-4 border-t" style={{ borderColor: "var(--line)" }}>
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--blue)" }}>Scheduled ({notifications.length})</p>
        {notifications.length === 0 && <Empty>Nothing scheduled yet.</Empty>}
        {notifications.map((notification) => {
          const past = new Date(notification.date + "T00:00:00").getTime() + notification.t * 60000 <= Date.now();
          return <div key={notification.id} className="flex items-center gap-2 border-t pt-2" style={{ borderColor: "var(--line)" }}>
            <div className="flex-1 min-w-0">
              <p className="text-sm truncate">{notification.title}</p>
              <p className="text-xs tabular-nums" style={{ color: "var(--t2)" }}>{formatDate(notification.date, "DMY")} {formatTime(notification.t)} {"\u00b7"} {past ? "Due" : "Scheduled"}</p>
            </div>
            <button onClick={() => deleteNotification(notification.id)} aria-label={"Delete " + notification.title} className="text-sm px-2" style={{ color: "var(--red)" }}>{"\ud83d\uddd1"}</button>
          </div>;
        })}
      </div>
      <div className="space-y-2 pt-4 border-t" style={{ borderColor: "var(--line)" }}>
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "var(--blue)" }}>Command line</p>
        <div className="rounded-xl p-3 font-mono text-xs space-y-2 max-h-48 overflow-y-auto" style={{ background: "#0B0F14", color: "#9AE6B4" }} role="log" aria-live="polite">
          {cmdLog.length === 0 && <p style={{ color: "#6B7380" }}>Type help to see commands.</p>}
          {cmdLog.map((line, index) => <div key={index}><p style={{ color: "#E5E7EB" }}>{"> "}{line.c}</p><pre className="whitespace-pre-wrap" style={{ color: line.ok ? "#9AE6B4" : "#FCA5A5" }}>{line.o}</pre></div>)}
        </div>
        <div className="flex gap-2 items-center rounded-xl px-3 py-2 font-mono text-sm" style={{ background: "#0B0F14", color: "#9AE6B4" }}>
          <span>{">"}</span>
          <input value={cmdIn} onChange={(event) => onCommandChange(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") onRunCommand(cmdIn); }} placeholder='notify "Pay rent" 25/10/2026 09:00' aria-label="Command input" autoCapitalize="off" autoCorrect="off" spellCheck={false} className="flex-1 min-w-0 bg-transparent outline-none" style={{ color: "#E5E7EB" }} />
          <button onClick={() => onRunCommand(cmdIn)} aria-label="Run command" className="text-xs font-bold px-2 py-1 rounded-lg" style={{ background: "#1F2937", color: "#9AE6B4" }}>RUN</button>
        </div>
      </div>
    </Sheet>
  );
};
