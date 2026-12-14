import { useCallback, useEffect, useRef, useState } from "react";
import { loadGoogleIdentity } from "../lib/drive";
import { prepareDriveBackupSync } from "../lib/driveBackupSync";
import { decideSync } from "../lib/driveSync";
import { clearDriveBackupPassphrase, getDriveBackupPassphrase, setDriveBackupPassphrase } from "../lib/drivePassphrase";

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const DRIVE_PREFERENCES_KEY = "zs_drive";

export const getLastSyncedAt = () => {
  try {
    const preferences = JSON.parse(localStorage.getItem(DRIVE_PREFERENCES_KEY) || "null");
    return Number.isFinite(preferences?.last) && preferences.last > 0 ? preferences.last : null;
  } catch {
    return null;
  }
};

export const useDriveSync = ({
  saved, applyData, collectBackup, flash, clock,
  rawExtras, rawBacklog, rawMedications, done, skipped, taken, freq, shift, consultState, off, compact,
  snz, dis, remDef, baseCur, autoRead, restS, restE, rawLedger, budget, creditOpen, mCredit,
  rawHabits, rawGoals, surplus, notifOn, rawNotifLog, rawChecks, rawNotifs, touched, creditPaid, smallText, emg, rawVitals,
}) => {
  const [dv, setDv] = useState(() => { try { return JSON.parse(localStorage.getItem(DRIVE_PREFERENCES_KEY)) || {}; } catch (e) { return {}; } });
  const [dOpen, setDOpen] = useState(false), [dBusy, setDBusy] = useState(false), [dErr, setDErr] = useState("");
  const [drivePassphrasePrompt, setDrivePassphrasePrompt] = useState(false), [drivePassphraseError, setDrivePassphraseError] = useState(""), [driveModeChange, setDriveModeChange] = useState(null);
  const tok = useRef(null);
  const syncRunning = useRef(false);
  const maintenanceRunning = useRef(false);
  const runWhenSyncIdle = useCallback(async (operation) => {
    if (syncRunning.current || maintenanceRunning.current) return false;
    maintenanceRunning.current = true;
    try {
      await operation();
      return true;
    } finally {
      maintenanceRunning.current = false;
    }
  }, []);
  const patchDv = (p) => setDv((v) => { const n = { ...v, ...p }; try { localStorage.setItem(DRIVE_PREFERENCES_KEY, JSON.stringify(n)); } catch (e) {} return n; });
  const loadGsi = (cb, er) => loadGoogleIdentity().then(cb).catch(er);
  useEffect(() => { if (dOpen) loadGsi(); }, [dOpen]);
  const getToken = () => new Promise((res, rej) => {
    console.log("Google Client ID defined:", Boolean(GOOGLE_CLIENT_ID));
    if (!GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID.startsWith("YOUR_GOOGLE_CLIENT_ID")) return rej(new Error("Google Client ID is missing. Check VITE_GOOGLE_CLIENT_ID in .env and restart the dev server."));
    if (tok.current && tok.current.exp > Date.now() + 60000) return res(tok.current.t);
    loadGsi(() => { try { window.google.accounts.oauth2.initTokenClient({ client_id: GOOGLE_CLIENT_ID, scope: "https://www.googleapis.com/auth/drive.appdata", callback: (r) => { if (r.error) return rej(new Error(r.error_description || r.error)); tok.current = { t: r.access_token, exp: Date.now() + (r.expires_in || 3600) * 1000 }; res(r.access_token); }, error_callback: (e) => rej(new Error(e.type === "popup_closed" ? "Sign-in was cancelled." : "Sign-in failed. Allow pop-ups for Google sign-in."))}).requestAccessToken(); } catch (e) { rej(e); } }, rej);
  });
  const sync = async (options = {}) => {
    const { passphrase: passphraseOverride, confirmedModeChange = null } = options && typeof options === "object" ? options : {};
    let backupOverLimit = false;
    if (syncRunning.current || maintenanceRunning.current) {
      setDErr("A Drive sync or local cleanup is already in progress.");
      return false;
    }
    syncRunning.current = true;
    setDBusy(true);
    setDErr("");
    try {
      const H = { Authorization: "Bearer " + (await getToken()) }, API = "https://www.googleapis.com/", ok = (r) => {
        if (!r.ok) throw new Error("Google Drive error " + r.status + (r.status === 403 ? " (is the Drive API enabled?)" : ""));
        return r;
      };
      const q = await (await ok(await fetch(API + "drive/v3/files?spaces=appDataFolder&fields=files(id)&q=" + encodeURIComponent("name='zs_data_v1.json'"), { headers: H }))).json();
      const local = await collectBackup(saved.current);
      const f = q.files && q.files[0];
      const remote = f
        ? await (await ok(await fetch(API + "drive/v3/files/" + f.id + "?alt=media", { headers: H }))).json()
        : null;
      const localHasData = ["extras", "backlog", "done", "skipped", "taken", "medications", "ledger", "habits", "goals", "checks", "notifs", "notifLog", "vitals"]
        .some((key) => {
          if (["extras", "backlog", "medications", "ledger", "habits", "goals", "checks", "notifs", "notifLog", "vitals"].includes(key)) {
            return Array.isArray(local[key]) &&
              local[key].some((item) => item && typeof item === "object" && item.deleted !== true);
          }
          return Array.isArray(local[key])
            ? local[key].length > 0
            : local[key] && Object.keys(local[key]).length > 0;
        });
      const timestampAction = decideSync({
        localUpdatedAt: local.updatedAt ?? local.savedAt ?? 0,
        remoteUpdatedAt: remote?.updatedAt ?? remote?.savedAt ?? 0,
        remoteExists: !!f,
        lastSyncedAt: dv.last,
        remoteEncrypted: !!remote?.enc,
        localHasData,
      }).action;
      const decision = await prepareDriveBackupSync({
        localBackup: local,
        remoteBackup: remote,
        driveEncrypt: dv.driveEncrypt === true,
        passphrase: passphraseOverride ?? getDriveBackupPassphrase(),
        confirmedModeChange,
        timestampAction,
      });

      if (decision.action === "request-passphrase") {
        if (decision.error) clearDriveBackupPassphrase();
        setDrivePassphrasePrompt(true);
        setDrivePassphraseError(decision.error || "");
        setDriveModeChange(null);
        setDOpen(true);
        return;
      }
      if (decision.action === "confirm-mode-change") {
        setDrivePassphrasePrompt(false);
        setDriveModeChange(decision);
        setDOpen(true);
        return;
      }
      if (decision.action === "error") throw new Error(decision.error);

      let res;
      let uploadJson;
      if (decision.action === "restore") {
        backupOverLimit = new Blob([JSON.stringify(remote)]).size > 8 * 1024 * 1024;
        await applyData(decision.backup);
        res = "Restored newer backup";
      } else {
        uploadJson = JSON.stringify(decision.backup);
        backupOverLimit = new Blob([uploadJson]).size > 8 * 1024 * 1024;
        if (f) {
          await ok(await fetch(API + "upload/drive/v3/files/" + f.id + "?uploadType=media", {
            method: "PATCH",
            headers: { ...H, "Content-Type": "application/json" },
            body: uploadJson,
          }));
        } else {
          const boundary = "zsb";
          const multipart = "--" + boundary + "\r\nContent-Type: application/json\r\n\r\n"
            + JSON.stringify({ name: "zs_data_v1.json", parents: ["appDataFolder"] })
            + "\r\n--" + boundary + "\r\nContent-Type: application/json\r\n\r\n"
            + uploadJson + "\r\n--" + boundary + "--";
          await ok(await fetch(API + "upload/drive/v3/files?uploadType=multipart", {
            method: "POST",
            headers: { ...H, "Content-Type": "multipart/related; boundary=" + boundary },
            body: multipart,
          }));
        }
        res = "Backed up";
      }
      setDrivePassphrasePrompt(false);
      setDrivePassphraseError("");
      setDriveModeChange(null);
      patchDv({ linked: true, last: Date.now() });
      flash(res + (backupOverLimit ? " \u00b7 note: backup is larger than 8 MB" : "") + " \u00b7 Google Drive");
    } catch (e) {
      setDErr(e.message || "Sync failed");
      if (backupOverLimit) flash("Backup is larger than 8 MB; the Drive operation may fail \u00b7 Google Drive");
    } finally {
      syncRunning.current = false;
      setDBusy(false);
    }
  };
  const submitDrivePassphrase = (passphrase) => {
    setDriveBackupPassphrase(passphrase);
    setDrivePassphraseError("");
    sync({ passphrase });
  };
  const cancelDrivePassphrase = () => {
    clearDriveBackupPassphrase();
    setDrivePassphrasePrompt(false);
    setDrivePassphraseError("");
  };
  const confirmDriveModeChange = () => {
    const confirmation = driveModeChange?.confirmation;
    setDriveModeChange(null);
    if (confirmation) sync({ confirmedModeChange: confirmation });
  };
  const driveOff = () => { try { window.google.accounts.oauth2.revoke(tok.current.t); } catch (e) {} tok.current = null; patchDv({ linked: false, last: null }); setDErr(""); };
  const connected = !!(tok.current && tok.current.exp > clock.getTime());
  const mins = dv.last ? Math.floor((clock.getTime() - dv.last) / 60000) : 0;
  const dStatus = connected ? "Connected to Google Drive \u2022 Synced " + (dv.last ? (mins < 1 ? "just now" : mins + " min ago") : "not yet") : dv.linked ? "Linked to Google Drive \u2022 Sign in again to sync" : "Not connected to Google Drive";
  useEffect(() => { if (!connected || dv.auto === false) return; const i = setTimeout(sync, 8000); return () => clearTimeout(i); }, [rawExtras, rawBacklog, rawMedications, done, skipped, taken, freq, shift, consultState, off, compact, snz, dis, remDef, baseCur, autoRead, restS, restE, rawLedger, budget, creditOpen, mCredit, rawHabits, rawGoals, surplus, notifOn, rawNotifLog, rawChecks, rawNotifs, touched, creditPaid, smallText, emg, rawVitals]);

  return {
    open: dOpen,
    setOpen: setDOpen,
    connected,
    status: dStatus,
    busy: dBusy,
    error: dErr,
    linked: dv.linked,
    autoSync: dv.auto !== false,
    sync,
    toggleAuto: () => patchDv({ auto: dv.auto === false }),
    disconnect: driveOff,
    driveEncrypt: dv.driveEncrypt === true,
    toggleEncrypt: (enabled) => patchDv({ driveEncrypt: enabled }),
    setPassphrase: setDriveBackupPassphrase,
    clearPassphrase: clearDriveBackupPassphrase,
    passphrasePrompt: drivePassphrasePrompt,
    passphraseError: drivePassphraseError,
    submitPassphrase: submitDrivePassphrase,
    cancelPassphrase: cancelDrivePassphrase,
    modeChangePrompt: driveModeChange,
    confirmModeChange: confirmDriveModeChange,
    cancelModeChange: () => setDriveModeChange(null),
    close: () => setDOpen(false),
    runWhenSyncIdle,
  };
};
