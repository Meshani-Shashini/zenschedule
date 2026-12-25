import { useCallback, useEffect, useRef, useState } from "react";
import { decryptBackup, encryptBackup, isEncryptedBackup } from "../lib/backupCrypto";
import { clearDriveBackupPassphrase, getDriveBackupPassphrase, setDriveBackupPassphrase } from "../lib/drivePassphrase";
import { loadGoogleIdentity } from "../lib/drive";
import { getDeviceId } from "../lib/deviceIds";
import { deleteImage } from "../lib/imageStore";
import { recordSync } from "../lib/recordSync";
import { requestSyncLock } from "../lib/syncLock";
import {
  createDriveRecordTransport,
  createSafetyGatedTransport,
  PRESYNC_BACKUP_KEY,
  PRESYNC_IMAGES_OMITTED_KEY,
  PRESYNC_PROMPT_DEVICE_KEY,
  PRESYNC_SAFETY_DEVICE_KEY,
  prepareSafetyCopyData,
  uploadDriveSafetyCopy,
  withoutImageData,
} from "../lib/driveRecordTransport";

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

const readDrivePreferences = () => {
  try {
    const preferences = JSON.parse(localStorage.getItem(DRIVE_PREFERENCES_KEY) || "{}");
    return preferences && typeof preferences === "object" && !Array.isArray(preferences)
      ? preferences
      : {};
  } catch {
    return {};
  }
};

const runSummary = (status, message, result = {}) => ({
  status,
  message,
  pulled: Number.isFinite(result.pulled) && result.pulled > 0 ? Math.floor(result.pulled) : 0,
  pushed: Number.isFinite(result.pushed) && result.pushed > 0 ? Math.floor(result.pushed) : 0,
  rejected: Array.isArray(result.rejected)
    ? result.rejected.length
    : Number.isFinite(result.rejected) && result.rejected > 0
      ? Math.floor(result.rejected)
      : 0,
});

export const useDriveSync = ({
  saved, applyData, commitState, canSync = () => true, collectBackup, platform = "android",
  storePreSyncBackup, loadPreSyncBackup, flash, clock,
  rawExtras, rawBacklog, rawMedications, done, skipped, taken, freq, shift, consultState, off, compact,
  snz, dis, remDef, baseCur, autoRead, restS, restE, rawLedger, budget, creditOpen, mCredit,
  rawHabits, rawGoals, surplus, notifOn, rawNotifLog, rawChecks, rawNotifs, touched, creditPaid, fontSize, profile, emg, rawVitals, syncRecords,
}) => {
  const [dv, setDv] = useState(readDrivePreferences);
  const [dOpen, setDOpen] = useState(false), [dBusy, setDBusy] = useState(false), [dErr, setDErr] = useState("");
  const [drivePassphrasePrompt, setDrivePassphrasePrompt] = useState(false), [drivePassphraseError, setDrivePassphraseError] = useState(""), [driveModeChange, setDriveModeChange] = useState(null);
  const [safetyPrompt, setSafetyPrompt] = useState(null);
  const [recoveryPrompt, setRecoveryPrompt] = useState(false);
  const tok = useRef(null);
  const pendingTokenCancel = useRef(null);
  const syncRunning = useRef(false);
  const maintenanceRunning = useRef(false);
  const idleResolvers = useRef([]);
  const safetyPromptResolver = useRef(null);
  const notifyIdle = () => {
    if (syncRunning.current || maintenanceRunning.current) return;
    while (idleResolvers.current.length) idleResolvers.current.shift()();
  };
  const waitForIdle = useCallback(() => {
    if (!syncRunning.current && !maintenanceRunning.current) return Promise.resolve();
    return new Promise((resolve) => idleResolvers.current.push(resolve));
  }, []);
  const runWhenSyncIdle = useCallback(async (operation) => {
    if (syncRunning.current || maintenanceRunning.current || canSync() !== true) return false;
    maintenanceRunning.current = true;
    try {
      await operation();
      return true;
    } finally {
      maintenanceRunning.current = false;
      notifyIdle();
    }
  }, [canSync]);
  const patchDv = (patch) => setDv((value) => {
    const next = { ...value, ...patch };
    try {
      localStorage.setItem(DRIVE_PREFERENCES_KEY, JSON.stringify(next));
    } catch (error) {
      setDErr("Drive preferences could not be saved: " + (error.message || "storage unavailable"));
    }
    return next;
  });
  const saveLastResult = (lastResult) => {
    const next = { ...readDrivePreferences(), lastResult };
    localStorage.setItem(DRIVE_PREFERENCES_KEY, JSON.stringify(next));
    setDv(next);
  };
  const loadGsi = (success, failure) => loadGoogleIdentity().then(success).catch(failure);
  useEffect(() => {
    if (dOpen && platform === "android") loadGsi(() => {}, (error) => setDErr(error.message));
  }, [dOpen, platform]);

  const getToken = () => new Promise((resolve, reject) => {
    if (!GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID.startsWith("YOUR_GOOGLE_CLIENT_ID")) {
      reject(new Error("Google Client ID is missing. Check VITE_GOOGLE_CLIENT_ID in .env and restart the dev server."));
      return;
    }
    if (tok.current && tok.current.exp > Date.now() + 60000) {
      resolve(tok.current.t);
      return;
    }
    let cancelled = false;
    let settled = false;
    const rejectOnce = (error) => {
      if (settled) return;
      settled = true;
      if (pendingTokenCancel.current === cancel) pendingTokenCancel.current = null;
      reject(error);
    };
    const resolveOnce = (token) => {
      if (settled) return;
      settled = true;
      if (pendingTokenCancel.current === cancel) pendingTokenCancel.current = null;
      resolve(token);
    };
    const cancel = () => {
      cancelled = true;
      rejectOnce(new Error("Drive sync was cancelled because the vault is locking."));
    };
    pendingTokenCancel.current = cancel;
    loadGsi(() => {
      if (cancelled) return;
      try {
        window.google.accounts.oauth2.initTokenClient({
          client_id: GOOGLE_CLIENT_ID,
          scope: "https://www.googleapis.com/auth/drive.appdata",
          callback: (response) => {
            if (response.error) {
              rejectOnce(new Error(response.error_description || response.error));
              return;
            }
            tok.current = {
              t: response.access_token,
              exp: Date.now() + (response.expires_in || 3600) * 1000,
            };
            resolveOnce(response.access_token);
          },
          error_callback: (error) => rejectOnce(new Error(
            error.type === "popup_closed"
              ? "Sign-in was cancelled."
              : "Sign-in failed. Allow pop-ups for Google sign-in.",
          )),
        }).requestAccessToken();
      } catch (error) {
        rejectOnce(error);
      }
    }, rejectOnce);
  });

  const resolveSafetyPrompt = (proceed) => {
    const resolve = safetyPromptResolver.current;
    safetyPromptResolver.current = null;
    setSafetyPrompt(null);
    if (resolve) resolve(proceed);
  };

  const cancelForVaultLock = useCallback(() => {
    pendingTokenCancel.current?.();
    if (safetyPromptResolver.current) resolveSafetyPrompt(false);
    setDrivePassphrasePrompt(false);
    setDriveModeChange(null);
    setRecoveryPrompt(false);
  }, []);

  const ensureFirstWriteSafety = async ({
    state, deviceId, token, passphrase, targetEncrypted, onAuthError,
  }) => {
    if (canSync() !== true) throw new Error("Sync is unavailable while the vault is locked.");
    const completedDevice = localStorage.getItem(PRESYNC_SAFETY_DEVICE_KEY);
    const safetyCopyExists = completedDevice === deviceId &&
      localStorage.getItem(PRESYNC_BACKUP_KEY);
    if (!safetyCopyExists) {
      const fullBackup = await collectBackup(state);
      if (canSync() !== true) throw new Error("Sync was cancelled because the vault is locking.");
      const safety = prepareSafetyCopyData(fullBackup);
      await storePreSyncBackup(withoutImageData(state));
      if (canSync() !== true) throw new Error("Sync was cancelled because the vault is locking.");
      const driveData = targetEncrypted
        ? await encryptBackup(safety.data, passphrase)
        : safety.data;
      await uploadDriveSafetyCopy({
        getToken: async () => token,
        data: driveData,
        deviceId,
        onAuthError,
      });
      if (canSync() !== true) throw new Error("Sync was cancelled because the vault is locking.");
      localStorage.setItem(PRESYNC_SAFETY_DEVICE_KEY, deviceId);
      localStorage.setItem(PRESYNC_IMAGES_OMITTED_KEY, safety.imagesOmitted ? "true" : "false");
      setSafetyPrompt({ imagesOmitted: safety.imagesOmitted });
    } else if (localStorage.getItem(PRESYNC_PROMPT_DEVICE_KEY) === deviceId) {
      return;
    } else {
      setSafetyPrompt({
        imagesOmitted: localStorage.getItem(PRESYNC_IMAGES_OMITTED_KEY) === "true",
      });
    }

    setDOpen(true);
    const proceed = await new Promise((resolve) => {
      safetyPromptResolver.current = resolve;
    });
    if (canSync() !== true) throw new Error("Sync was cancelled because the vault is locking.");
    if (!proceed) throw new Error("Sync was cancelled before the first record-level write.");
    localStorage.setItem(PRESYNC_PROMPT_DEVICE_KEY, deviceId);
  };

  const saveSuccessfulSyncTime = (timestamp, result) => {
    const lastResult = runSummary("synced", "Sync completed", result);
    const next = {
      ...readDrivePreferences(),
      linked: true,
      last: timestamp,
      lastSuccessful: timestamp,
      lastResult,
    };
    localStorage.setItem(DRIVE_PREFERENCES_KEY, JSON.stringify(next));
    setDv(next);
  };

  const runSync = async (options = {}) => {
    const { passphrase: passphraseOverride, confirmedModeChange = null, recovery } =
      options && typeof options === "object" ? options : {};
    if (platform !== "android") return false;
    if (syncRunning.current || maintenanceRunning.current) {
      setDErr("A Drive sync or local cleanup is already in progress.");
      return false;
    }
    if (canSync() !== true) {
      setDErr("Sync is unavailable while the app is locked or hydrating.");
      return false;
    }

    syncRunning.current = true;
    setDBusy(true);
    setDErr("");
    let lastRunResult = null;
    try {
      const token = await getToken();
      if (canSync() !== true) throw new Error("Sync was cancelled because the vault is locking.");
      const onAuthError = () => { tok.current = null; };
      const transport = createDriveRecordTransport({
        getToken: async () => token,
        onAuthError,
      });
      const snapshot = await transport.read();
      if (canSync() !== true) throw new Error("Sync was cancelled because the vault is locking.");
      const remoteEncrypted = isEncryptedBackup(snapshot?.data);
      const targetEncrypted = dv.driveEncrypt === true;
      const passphrase = passphraseOverride ?? getDriveBackupPassphrase();

      if (remoteEncrypted && !passphrase) {
        setDrivePassphrasePrompt(true);
        setDrivePassphraseError("");
        setDriveModeChange(null);
        setDOpen(true);
        return false;
      }
      if (remoteEncrypted && passphrase) {
        try {
          await decryptBackup(snapshot.data, passphrase);
          if (canSync() !== true) throw new Error("Sync was cancelled because the vault is locking.");
        } catch (error) {
          if (error?.code === "BAD_PASSPHRASE") {
            saveLastResult(runSummary("error", "Incorrect backup passphrase"));
            clearDriveBackupPassphrase();
            setDrivePassphrasePrompt(true);
            setDrivePassphraseError("That passphrase is incorrect. Try again.");
            setDriveModeChange(null);
            setDOpen(true);
            return false;
          }
          throw error;
        }
      }

      if (snapshot && remoteEncrypted !== targetEncrypted) {
        const confirmation = `${remoteEncrypted ? "encrypted" : "plain"}-to-${targetEncrypted ? "encrypted" : "plain"}`;
        if (confirmedModeChange !== confirmation) {
          setDrivePassphrasePrompt(false);
          setDriveModeChange({
            confirmation,
            message: `This will replace the current ${remoteEncrypted ? "encrypted" : "unencrypted"} Google Drive backup with an ${targetEncrypted ? "encrypted" : "unencrypted"} record backup. Continue?`,
          });
          setDOpen(true);
          return false;
        }
      }
      if (targetEncrypted && !passphrase) {
        setDrivePassphrasePrompt(true);
        setDrivePassphraseError("");
        setDriveModeChange(null);
        setDOpen(true);
        return false;
      }

      const deviceId = getDeviceId();
      let committedState = saved.current;
      const guardedTransport = createSafetyGatedTransport(transport, async () => {
        await ensureFirstWriteSafety({
          state: committedState,
          deviceId,
          token,
          passphrase,
          targetEncrypted,
          onAuthError,
        });
        if (canSync() !== true) throw new Error("Sync was cancelled because the vault is locking.");
      });
      if (canSync() !== true) throw new Error("Sync was cancelled because the vault is locking.");
      const result = await recordSync({
        transport: guardedTransport,
        localState: saved.current,
        commitState: async (state) => {
          await commitState(state);
          committedState = state;
        },
        canSync,
        lastSyncedAt: getLastSyncedAt(),
        recovery,
        deviceId,
        passphrase,
        encryptRemote: targetEncrypted,
        modeChangeConfirmed: confirmedModeChange != null,
      });
      lastRunResult = result;

      if (result.status === "recovery-required") {
        saveLastResult(runSummary("error", "Recovery required before syncing", result));
        setRecoveryPrompt(true);
        setDOpen(true);
        return result;
      }
      if (result.status !== "synced") throw new Error(result.error || "Drive sync failed.");

      const syncedAt = Date.now();
      saveSuccessfulSyncTime(syncedAt, result);
      setDrivePassphrasePrompt(false);
      setDrivePassphraseError("");
      setDriveModeChange(null);
      setRecoveryPrompt(false);
      const imageResults = await Promise.all(result.purged.imageIdsToDelete.map(async (id) => ({
        id,
        deleted: await deleteImage(id),
      })));
      const failedImageDeletes = imageResults.filter(({ deleted }) => !deleted).length;
      flash(failedImageDeletes
        ? `Synced with Google Drive; ${failedImageDeletes} old image(s) could not be removed`
        : "Synced with Google Drive");
      return result;
    } catch (error) {
      const message = error.message || "Sync failed";
      try {
        saveLastResult(runSummary("error", message, lastRunResult || {}));
      } catch (saveError) {
        setDErr(`${message}; sync status could not be saved: ${saveError.message || "storage unavailable"}`);
        return false;
      }
      setDErr(message);
      return false;
    } finally {
      syncRunning.current = false;
      setDBusy(false);
      notifyIdle();
    }
  };

  const sync = async (options = {}) => {
    try {
      return await requestSyncLock(() => runSync(options));
    } catch (error) {
      setDErr(error.message || "Could not acquire the sync lock.");
      return false;
    }
  };

  const downloadPreSyncBackup = async () => {
    try {
      const backup = await loadPreSyncBackup();
      if (!backup) throw new Error("The local safety backup is unavailable.");
      const json = JSON.stringify(backup);
      const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "zenschedule-presync-backup.json";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setDErr("The local backup could not be downloaded: " + (error.message || "unknown error"));
    }
  };
  const downloadForceResyncBackup = async () => {
    try {
      const backup = await collectBackup(saved.current);
      const json = JSON.stringify(backup);
      const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "zenschedule-pre-resync-backup.json";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    } catch (error) {
      setDErr("The local safety backup could not be downloaded: " + (error.message || "unknown error"));
      return false;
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
  const resolveRecovery = (action) => {
    setRecoveryPrompt(false);
    sync({ recovery: action });
  };
  const driveOff = async () => {
    if (syncRunning.current || maintenanceRunning.current) {
      setDErr("Wait for the current Drive operation to finish before disconnecting.");
      return false;
    }

    maintenanceRunning.current = true;
    setDBusy(true);
    setDErr("");
    let revokeError = null;
    try {
      const accessToken = tok.current?.t;
      const oauth = typeof window === "undefined" ? null : window.google?.accounts?.oauth2;
      if (accessToken && typeof oauth?.revoke === "function") {
        try {
          oauth.revoke(accessToken);
        } catch (error) {
          revokeError = error;
        }
      }

      tok.current = null;
      clearDriveBackupPassphrase();
      patchDv({ linked: false, auto: false });
      if (revokeError) {
        setDErr(`Disconnected locally, but Google token revocation failed: ${revokeError.message || "unknown error"}`);
      }
      return !revokeError;
    } finally {
      maintenanceRunning.current = false;
      setDBusy(false);
      notifyIdle();
    }
  };
  const closeDriveSheet = () => {
    if (safetyPromptResolver.current) resolveSafetyPrompt(false);
    setDOpen(false);
  };
  const connected = !!(tok.current && tok.current.exp > clock.getTime());
  const mins = dv.last ? Math.floor((clock.getTime() - dv.last) / 60000) : 0;
  const dStatus = connected
    ? "Connected to Google Drive • Synced " + (dv.last ? (mins < 1 ? "just now" : mins + " min ago") : "not yet")
    : dv.linked ? "Linked to Google Drive • Sign in again to sync" : "Not connected to Google Drive";

  useEffect(() => {
    if (platform !== "android" || !connected || dv.auto === false || canSync() !== true) return undefined;
    const timer = setTimeout(() => { sync(); }, 8000);
    return () => clearTimeout(timer);
  }, [
    platform, connected, dv.auto, canSync, syncRecords,
    rawExtras, rawBacklog, rawMedications, done, skipped, taken, freq, shift,
    consultState, off, compact, snz, dis, remDef, baseCur, autoRead, restS, restE,
    rawLedger, budget, creditOpen, mCredit, rawHabits, rawGoals, surplus, notifOn,
    rawNotifLog, rawChecks, rawNotifs, touched, creditPaid, fontSize, profile, emg, rawVitals,
  ]);

  return {
    open: dOpen,
    setOpen: setDOpen,
    connected,
    status: dStatus,
    busy: dBusy,
    error: dErr,
    lastSyncedAt: dv.lastSuccessful ?? dv.last,
    lastResult: dv.lastResult,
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
    recoveryPrompt,
    restoreFromDrive: () => resolveRecovery("restore-from-remote"),
    reinitializeDrive: () => resolveRecovery("reinit-remote-from-local"),
    forceFullResyncFromDrive: () => sync({ recovery: "restore-from-remote" }),
    downloadForceResyncBackup,
    safetyPrompt,
    downloadPreSyncBackup,
    continueAfterSafetyBackup: () => resolveSafetyPrompt(true),
    cancelSafetyBackup: () => resolveSafetyPrompt(false),
    close: closeDriveSheet,
    runWhenSyncIdle,
    waitForIdle,
    cancelForVaultLock,
  };
};
