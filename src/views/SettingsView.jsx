import { useRef, useState } from "react";
import { Bell, Download, Fingerprint, KeyRound, Siren, Trash2, Upload } from "lucide-react";
import { Accordion } from "../components/Accordion";
import { Button } from "../components/Button";
import { ListRow } from "../components/ListRow";
import { SegmentedControl } from "../components/SegmentedControl";
import { Toggle } from "../components/Toggle";
import { PinPad } from "../components/PinPad";
import { VAULT_AUTO_LOCK_OPTIONS } from "../lib/vaultAutoLock";

export const SettingsView = ({ data, actions, lockedContent }) => {
  const restoreInput = useRef(null);
  const [pwaDetailsOpen, setPwaDetailsOpen] = useState(false);
  const [vaultPassphrase, setVaultPassphrase] = useState("");
  const [vaultConfirmed, setVaultConfirmed] = useState(false);
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultError, setVaultError] = useState("");

  if (lockedContent) return lockedContent;

  const {
    CURS,
    DEFAULT_WH,
    REM_DEF,
    REM_OPTS,
    autoRead,
    autoLockMinutes,
    baseCur,
    bioAvail,
    bioOn,
    effSpan,
    effWH,
    fmt,
    hideDetailsOnLockScreen,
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
    vaultActive,
    workHrs,
  } = data;
  const {
    backupJson,
    chooseMode,
    clearAll,
    enableNotif,
    enableDeviceEncryption,
    p2,
    padPress,
    removePin,
    resetPad,
    restoreJson,
    setAutoRead,
    setAutoLockMinutes,
    setBaseCur,
    setEmgO,
    setHideDetailsOnLockScreen,
    setIsOverridden,
    setMCur,
    setPadVal,
    setNotifO,
    setRemDef,
    setRestE,
    setRestS,
    setSetLock,
    setSetup,
    setSmallText,
    setWorkHrs,
    setWhPart,
    setRepLock,
    setupDone,
  } = actions;

  const selectStyle = {
    height: 36,
    minHeight: 36,
    borderRadius: 10,
    background: "var(--card)",
    color: "var(--t1)",
    fontSize: "var(--fs-sm)",
  };
  const pwaDescriptionStyle = {
    color: "var(--t2)",
    fontSize: "var(--fs-xs)",
    ...(pwaDetailsOpen ? {} : {
      display: "-webkit-box",
      overflow: "hidden",
      WebkitBoxOrient: "vertical",
      WebkitLineClamp: 2,
    }),
  };
  const pinOptions = [
    { value: "pin", label: "PIN code", icon: KeyRound },
    { value: "bio", label: "Biometrics", icon: Fingerprint },
  ];
  const enableDeviceEncryptionAction = async () => {
    if (!vaultPassphrase || !vaultConfirmed || vaultBusy) return;
    setVaultBusy(true);
    setVaultError("");
    try {
      await enableDeviceEncryption(vaultPassphrase);
      setVaultPassphrase("");
      setVaultConfirmed(false);
    } catch (error) {
      setVaultError(error.message || "Device encryption could not be enabled.");
    } finally {
      setVaultBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <h2 className="text-lg font-bold">Settings</h2>
      <Accordion title="Profile">
        <div className="p-2">
          <ListRow icon={Siren} title="Emergency card" onClick={() => setEmgO(true)} />
        </div>
      </Accordion>

      <Accordion title="Preferences" defaultOpen>
        <div className="space-y-2 p-2">
          <ListRow
            title="Base currency"
            right={
              <select
                aria-label="Base currency"
                value={baseCur}
                onChange={(event) => { setBaseCur(event.target.value); setMCur(event.target.value); }}
                className="rounded-lg px-2 outline-none"
                style={selectStyle}
              >
                {CURS.map((currency) => <option key={currency}>{currency}</option>)}
              </select>
            }
          />
          <ListRow
            title="Rest period"
            subtitle="Home chores warn"
            right={
              <div className="flex items-center gap-1">
                <select aria-label="Rest period start" value={restS} onChange={(event) => setRestS(+event.target.value)} className="rounded-lg px-2 outline-none" style={selectStyle}>
                  {Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{p2(hour)}:00</option>)}
                </select>
                <span aria-hidden="true" style={{ color: "var(--t2)" }}>{"\u2013"}</span>
                <select aria-label="Rest period end" value={restE} onChange={(event) => setRestE(+event.target.value)} className="rounded-lg px-2 outline-none" style={selectStyle}>
                  {Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{p2(hour)}:00</option>)}
                </select>
              </div>
            }
          />
          <Accordion title="Default reminders">
            <div className="space-y-2 p-2">
              <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>Default reminder before a task, per tab (you can override it on each task)</p>
              {Object.keys(REM_DEF).map((group) => (
                <ListRow
                  key={group}
                  title={group === "Official" ? "Work / Official" : group}
                  right={
                    <select
                      aria-label={`${group} default reminder`}
                      value={remDef[group]}
                      onChange={(event) => setRemDef((current) => ({ ...current, [group]: +event.target.value }))}
                      className="rounded-lg px-2 outline-none"
                      style={selectStyle}
                    >
                      {REM_OPTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  }
                />
              ))}
            </div>
          </Accordion>
          <Toggle checked={smallText} onChange={setSmallText} label="Smaller text" />
        </div>
      </Accordion>

      <Accordion title="Working Hours">
        <div className="space-y-2 p-2">
          <Toggle checked={isOverridden} onChange={setIsOverridden} label="Override working hours" />
          <ListRow
            title={
              <span className="tabular-nums">
                {fmt(effWH.start)}-{fmt(effWH.end)} {"\u00b7"} {hm(effSpan)}/day
                {effWH.end <= effWH.start && " \u00b7 overnight"}
              </span>
            }
          />
          {isOverridden && (
            <>
              {[
                ["start", "Start time"],
                ["end", "End time"],
              ].map(([key, label]) => (
                <ListRow
                  key={key}
                  title={label}
                  right={
                    <div className="flex items-center gap-1">
                      <select
                        disabled={!isOverridden}
                        aria-label={`${label} hour`}
                        value={p2(Math.floor(workHrs[key] / 60))}
                        onChange={(event) => setWhPart(key, "h", event.target.value)}
                        className="rounded-lg px-2 outline-none disabled:opacity-50"
                        style={selectStyle}
                      >
                        {Array.from({ length: 24 }, (_, hour) => p2(hour)).map((hour) => <option key={hour}>{hour}</option>)}
                      </select>
                      <span aria-hidden="true" style={{ color: "var(--t2)" }}>:</span>
                      <select
                        disabled={!isOverridden}
                        aria-label={`${label} minute`}
                        value={p2(workHrs[key] % 60)}
                        onChange={(event) => setWhPart(key, "m", event.target.value)}
                        className="rounded-lg px-2 outline-none disabled:opacity-50"
                        style={selectStyle}
                      >
                        {["00", "15", "30", "45"].map((minute) => <option key={minute}>{minute}</option>)}
                      </select>
                    </div>
                  }
                />
              ))}
              <Button variant="ghost" size="sm" onClick={() => setWorkHrs({ ...DEFAULT_WH })}>
                Reset custom hours to default
              </Button>
            </>
          )}
        </div>
      </Accordion>

      <Accordion title="Notifications">
        <div className="space-y-2 p-2">
          <Button variant="secondary" size="sm" icon={Bell} className="w-full [&>.zs-button__surface]:w-full" onClick={enableNotif}>
            {notifOn ? "Browser notifications on" : "Enable browser notifications"}
          </Button>
          <Button variant="secondary" size="sm" icon={Bell} className="w-full [&>.zs-button__surface]:w-full" onClick={() => setNotifO(true)}>
            Notification tests &amp; commands
          </Button>
          <div className="flex items-start gap-2">
            <p className="min-w-0 flex-1" style={pwaDescriptionStyle}>
              A PWA cannot reliably run while it is closed. Supported browsers may schedule notifications through the service worker, but the browser and device control delivery. Otherwise, reminders can only alert while ZenSchedule is open; missed or due reminders appear the next time it opens.
            </p>
            <Button variant="ghost" size="sm" aria-expanded={pwaDetailsOpen} onClick={() => setPwaDetailsOpen((open) => !open)}>
              {pwaDetailsOpen ? "Less" : "More"}
            </Button>
          </div>
          <p className="text-xs" role="status" style={{ color: "var(--t2)" }}>{triggerStatus}</p>
          <Toggle checked={hideDetailsOnLockScreen} onChange={setHideDetailsOnLockScreen} label="Hide details on lock screen" />
          <Toggle checked={autoRead} onChange={setAutoRead} label="Read reminders aloud" />
        </div>
      </Accordion>

      <Accordion title="Security & Access">
        <div className="space-y-3 p-2">
          <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>Sign-in method</p>
          <SegmentedControl options={pinOptions} value={bioOn ? "bio" : "pin"} onChange={chooseMode} />
          <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>
            {bioAvail ? "Your PIN always works as a backup if fingerprint or face recognition fails." : "Biometrics aren't available on this device or browser, so the PIN is used."}
          </p>
          {setup ? (
            <div className="space-y-3">
              <p className="text-center font-semibold">
                {setup.stage === "enter" ? "Enter a new " + setup.len + "-digit PIN" : "Confirm your PIN"}
              </p>
              <PinPad len={setup.len} padVal={padVal} padErr={padErr} lockRemain={lockRemain} padShake={padShake} padBusy={padBusy} onDigit={(digit) => padPress(digit, setup.len, setupDone)} onDelete={() => setPadVal((value) => value.slice(0, -1))} onBiometric={null} />
              <Button variant="ghost" size="sm" className="w-full" onClick={() => { setSetup(null); resetPad(); }}>Cancel</Button>
            </div>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              className="w-full [&>.zs-button__surface]:w-full"
              onClick={() => { setSetup({ stage: "enter", first: "", len: 4 }); resetPad(); }}
            >
              {pin ? "Change PIN" : "Set PIN"}
            </Button>
          )}
          {pin && !setup && <ListRow title="Remove PIN" danger onClick={removePin} />}
          {pin && (
            <>
              <Toggle checked={setLock} onChange={setSetLock} label="Require PIN to open Settings" />
              <Toggle checked={repLock} onChange={setRepLock} label="Require PIN to open Reports" />
            </>
          )}
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>Lock encrypted data after app is hidden</span>
            <select
              aria-label="Vault auto-lock time"
              value={autoLockMinutes}
              onChange={(event) => setAutoLockMinutes(event.target.value)}
              className="rounded-lg px-2 outline-none"
              style={selectStyle}
            >
              {VAULT_AUTO_LOCK_OPTIONS.map((minutes) => (
                <option key={minutes} value={minutes}>{minutes} min</option>
              ))}
            </select>
          </label>
          <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>
            Applies to encrypted data on this device. The default is 5 minutes.
          </p>
        </div>
      </Accordion>

      <Accordion title="Data">
        <div className="space-y-2 p-2">
          <div className="space-y-3 rounded-xl p-3" style={{ background: "var(--card)" }}>
            <p className="font-semibold" style={{ color: "var(--t1)", fontSize: "var(--fs-sm)" }}>
              Encrypt data on this device
            </p>
            <p role="note" style={{ color: "var(--am)", fontSize: "var(--fs-xs)" }}>
              A forgotten passphrase cannot be recovered; only your backup file can restore data.
            </p>
            {vaultActive ? (
              <p role="status" style={{ color: "var(--em)", fontSize: "var(--fs-xs)" }}>
                This device&apos;s saved data is encrypted. The vault passphrase is separate from your app PIN.
              </p>
            ) : (
              <>
                <p style={{ color: "var(--t2)", fontSize: "var(--fs-xs)" }}>
                  Your vault passphrase is separate from your app PIN.
                </p>
                <label className="block space-y-1">
                  <span className="text-xs" style={{ color: "var(--t2)" }}>Vault passphrase</span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    value={vaultPassphrase}
                    onChange={(event) => setVaultPassphrase(event.target.value)}
                    className="w-full rounded-xl px-3 py-2.5 text-sm outline-none"
                    style={{ background: "var(--deep)", color: "var(--t1)" }}
                  />
                </label>
                <label className="flex items-start gap-2 text-xs" style={{ color: "var(--t2)" }}>
                  <input
                    type="checkbox"
                    required
                    checked={vaultConfirmed}
                    onChange={(event) => setVaultConfirmed(event.target.checked)}
                    className="mt-0.5"
                  />
                  <span>I understand that a forgotten vault passphrase cannot be recovered.</span>
                </label>
                {vaultError && <p role="alert" style={{ color: "var(--red)", fontSize: "var(--fs-xs)" }}>{vaultError}</p>}
                <Button
                  variant="danger"
                  size="sm"
                  className="w-full [&>.zs-button__surface]:w-full"
                  disabled={!vaultPassphrase || !vaultConfirmed || vaultBusy}
                  onClick={enableDeviceEncryptionAction}
                >
                  {vaultBusy ? "Downloading backup and encrypting…" : "Encrypt data on this device"}
                </Button>
              </>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" size="sm" icon={Download} className="flex-1 min-w-0 [&>.zs-button__surface]:w-full" onClick={backupJson}>
              Backup
            </Button>
            <Button variant="secondary" size="sm" icon={Upload} className="flex-1 min-w-0 [&>.zs-button__surface]:w-full" onClick={() => restoreInput.current?.click()}>
              Restore
            </Button>
            <input ref={restoreInput} type="file" accept=".json,application/json" hidden aria-label="Restore backup file" onChange={restoreJson} />
          </div>
          <Button variant="danger" size="sm" icon={Trash2} className="w-full [&>.zs-button__surface]:w-full" onClick={clearAll}>
            Clear all data
          </Button>
        </div>
      </Accordion>
    </div>
  );
};
