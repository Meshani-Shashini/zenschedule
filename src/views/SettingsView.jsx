import { PinPad } from "../components/PinPad";

export const SettingsView = ({ data, actions, lockedContent }) => {
  if (lockedContent) return lockedContent;

  const {
    C,
    CURS,
    DEFAULT_WH,
    REM_DEF,
    REM_OPTS,
    autoRead,
    baseCur,
    bioAvail,
    bioOn,
    effSpan,
    effWH,
    fmt,
    hm,
    isOverridden,
    lockRemain,
    notifOn,
    padBusy,
    padErr,
    padShake,
    padVal,
    pin,
    remDef,
    repLock,
    restE,
    restS,
    secLen,
    setLock,
    setup,
    smallText,
    triggerStatus,
    workHrs,
  } = data;
  const {
    backupJson,
    bioRun,
    chooseMode,
    clearAll,
    enableNotif,
    p2,
    padPress,
    removePin,
    resetPad,
    restoreJson,
    setAutoRead,
    setBaseCur,
    setEmgO,
    setIsOverridden,
    setMCur,
    setPadErr,
    setPadVal,
    setNotifO,
    setRemDef,
    setRepLock,
    setRestE,
    setRestS,
    setSetLock,
    setSetup,
    setSmallText,
    setWorkHrs,
    setWhPart,
    setupDone,
  } = actions;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold">Settings</h2>
      <div className="space-y-3">
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.blue }}>Profile</p>
        <button onClick={() => setEmgO(true)} className="w-full rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>{"\ud83d\ude91"} Emergency card</button>
      </div>
      <div className="space-y-3 pt-4 border-t" style={{ borderColor: C.line }}>
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.blue }}>Preferences &amp; Customization</p>
        <label className="flex items-center justify-between gap-3 text-sm">Base currency
          <select value={baseCur} onChange={(event) => { setBaseCur(event.target.value); setMCur(event.target.value); }} className="rounded-xl px-2 py-2 text-sm outline-none" style={{ background: C.card, color: C.t1 }}>{CURS.map((currency) => <option key={currency}>{currency}</option>)}</select>
        </label>
        <label className="flex items-center justify-between gap-3 text-sm">Rest period (Home chores warn)
          <span className="flex items-center gap-1">
            <select value={restS} onChange={(event) => setRestS(+event.target.value)} className="rounded-xl px-2 py-2 text-sm outline-none" style={{ background: C.card, color: C.t1 }}>{Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{p2(hour)}:00</option>)}</select>
            {"\u2013"}
            <select value={restE} onChange={(event) => setRestE(+event.target.value)} className="rounded-xl px-2 py-2 text-sm outline-none" style={{ background: C.card, color: C.t1 }}>{Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{p2(hour)}:00</option>)}</select>
          </span>
        </label>
        <p className="text-xs" style={{ color: C.t2 }}>Default reminder before a task, per tab (you can override it on each task)</p>
        {Object.keys(REM_DEF).map((group) => (
          <label key={group} className="flex items-center justify-between gap-3 text-sm">
            {group === "Official" ? "Work / Official" : group}
            <select value={remDef[group]} onChange={(event) => setRemDef((current) => ({ ...current, [group]: +event.target.value }))} className="rounded-xl px-2 py-2 text-sm outline-none" style={{ background: C.card, color: C.t1 }}>{REM_OPTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          </label>
        ))}
        <label className="flex items-center justify-between gap-3 text-sm">Smaller text (compact view)<input type="checkbox" checked={smallText} onChange={(event) => setSmallText(event.target.checked)} aria-label="Smaller text, compact view" className="w-5 h-5" /></label>
      </div>
      <div className="space-y-3 pt-4 border-t" style={{ borderColor: C.line }}>
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.blue }}>Working hours</p>
        <label className="flex items-center justify-between gap-3 text-sm">Override Default Working Hours<input type="checkbox" checked={isOverridden} onChange={(event) => setIsOverridden(event.target.checked)} aria-label="Override default working hours" className="w-5 h-5" /></label>
        <p className="text-xs" style={{ color: C.t2 }}>{isOverridden ? "Using your custom working hours." : "Using the system default (" + fmt(DEFAULT_WH.start) + "\u2013" + fmt(DEFAULT_WH.end) + "). Tick the box to set your own."}</p>
        <div className="grid grid-cols-2 gap-2">
          {[["start", "Start time"], ["end", "End time"]].map(([key, label]) => (
            <label key={key} className="text-xs block" style={{ color: C.t2 }}>{label} (24h)
              <div className="flex items-center gap-1 mt-1">
                <select disabled={!isOverridden} aria-label={label + " hour"} value={p2(Math.floor(workHrs[key] / 60))} onChange={(event) => setWhPart(key, "h", event.target.value)} className="rounded-xl px-2 py-2 text-sm outline-none disabled:opacity-50" style={{ background: C.card, color: C.t1 }}>{Array.from({ length: 24 }, (_, hour) => p2(hour)).map((hour) => <option key={hour}>{hour}</option>)}</select>
                <span>:</span>
                <select disabled={!isOverridden} aria-label={label + " minute"} value={p2(workHrs[key] % 60)} onChange={(event) => setWhPart(key, "m", event.target.value)} className="rounded-xl px-2 py-2 text-sm outline-none disabled:opacity-50" style={{ background: C.card, color: C.t1 }}>{["00", "15", "30", "45"].map((minute) => <option key={minute}>{minute}</option>)}</select>
              </div>
            </label>
          ))}
        </div>
        <p className="text-sm tabular-nums">Active: {fmt(effWH.start)}{"\u2013"}{fmt(effWH.end)} {"\u00b7"} {hm(effSpan)} per day{effWH.end <= effWH.start ? " (overnight)" : ""}</p>
        {isOverridden && <button onClick={() => setWorkHrs({ ...DEFAULT_WH })} className="text-xs underline" style={{ color: C.t2 }}>Reset custom hours to default</button>}
      </div>
      <div className="space-y-3 pt-4 border-t" style={{ borderColor: C.line }}>
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.blue }}>Notifications</p>
        <button onClick={() => setNotifO(true)} className="w-full rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.t1 }}>{"\ud83d\udd14"} Notification tests &amp; commands</button>
        <p className="text-xs" style={{ color: C.t2 }}>A PWA cannot reliably run while it is closed. Supported browsers may schedule notifications through the service worker, but the browser and device control delivery. Otherwise, reminders can only alert while ZenSchedule is open; missed or due reminders appear the next time it opens.</p>
        <p className="text-xs" role="status" style={{ color: C.t3 }}>{triggerStatus}</p>
      </div>
      <div className="space-y-3 pt-4 border-t" style={{ borderColor: C.line }}>
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.blue }}>Security &amp; Access</p>
        <div className="space-y-3">
          <p className="text-xs" style={{ color: C.t2 }}>Sign-in method</p>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => chooseMode("pin")} aria-pressed={!bioOn} className="rounded-xl py-3 text-sm font-semibold" style={{ background: !bioOn ? C.blue : C.card, color: !bioOn ? "#fff" : C.t1 }}>{"\ud83d\udd22"} PIN code</button>
            <button onClick={() => chooseMode("bio")} aria-pressed={bioOn} className="rounded-xl py-3 text-sm font-semibold" style={{ background: bioOn ? C.blue : C.card, color: bioOn ? "#fff" : bioAvail ? C.t1 : C.t3 }}>{"\ud83e\uddec"} Biometrics</button>
          </div>
          <p className="text-xs" style={{ color: C.t2 }}>{bioAvail ? "Your PIN always works as a backup if fingerprint or face recognition fails." : "Biometrics aren't available on this device or browser, so the PIN is used."}</p>
          {setup ? (
            <div className="space-y-3">
              <p className="text-sm text-center font-semibold">{setup.stage === "enter" ? "Enter a new " + setup.len + "-digit PIN" : "Confirm your PIN"}</p>
              <PinPad len={setup.len} padVal={padVal} padErr={padErr} lockRemain={lockRemain} padShake={padShake} padBusy={padBusy} onDigit={(digit) => padPress(digit, setup.len, setupDone)} onDelete={() => setPadVal((value) => value.slice(0, -1))} onBiometric={null} />
              <button onClick={() => { setSetup(null); resetPad(); }} className="w-full text-xs underline" style={{ color: C.t2 }}>Cancel</button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => { setSetup({ stage: "enter", first: "", len: 4 }); resetPad(); }} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.blue, color: "#fff" }}>{pin ? "Change PIN" : "Set PIN"}</button>
                {pin && <button onClick={removePin} className="rounded-xl py-3 text-sm font-semibold" style={{ background: C.card, color: C.red }}>Remove PIN</button>}
              </div>
            </div>
          )}
        </div>
        <button onClick={enableNotif} className="w-full rounded-xl py-2.5 text-sm font-semibold" style={{ background: C.card, color: notifOn ? C.em : C.t1 }}>{notifOn ? "\ud83d\udd14 Browser notifications on" : "Enable browser notifications"}</button>
        <label className="flex items-center justify-between gap-3 text-sm">Read reminders aloud automatically<input type="checkbox" checked={autoRead} onChange={(event) => setAutoRead(event.target.checked)} className="w-5 h-5" /></label>
        {pin && <><label className="flex items-center justify-between gap-3 text-sm">Require PIN to open Settings<input type="checkbox" checked={setLock} onChange={(event) => setSetLock(event.target.checked)} className="w-5 h-5" /></label><label className="flex items-center justify-between gap-3 text-sm">Require PIN to open Reports<input type="checkbox" checked={repLock} onChange={(event) => setRepLock(event.target.checked)} className="w-5 h-5" /></label></>}
      </div>
      <div className="space-y-3 pt-4 border-t" style={{ borderColor: C.line }}>
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.blue }}>Data management</p>
        <div className="grid grid-cols-3 gap-2">
          <button onClick={backupJson} className="rounded-xl py-2.5 text-xs font-semibold text-center cursor-pointer" style={{ background: C.card, color: C.t1 }}>{"\u2b07"} Backup</button>
          <label className="rounded-xl py-2.5 text-xs font-semibold text-center cursor-pointer" style={{ background: C.card, color: C.t1 }}>{"\u2b06"} Restore<input type="file" accept=".json,application/json" hidden onChange={restoreJson} /></label>
          <button onClick={clearAll} className="rounded-xl py-2.5 text-xs font-semibold text-center cursor-pointer" style={{ background: C.card, color: C.t1 }}>{"\ud83d\uddd1"} Clear all</button>
        </div>
      </div>
    </div>
  );
};
