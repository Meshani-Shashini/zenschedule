import { useCallback, useEffect, useRef, useState } from "react";
import SparkMD5 from "spark-md5";
import { exportDbSnapshot, getSyncJournalWatermark, markSnapshotSynced } from "../lib/db";
import { serializeSnapshot } from "../lib/driveSnapshot";
import { loadGoogleIdentity } from "../lib/drive";
import { createDriveSnapshotTransport } from "../lib/driveSnapshotTransport";
import { requestSyncLock } from "../lib/syncLock";

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.appdata";
const DRIVE_PREFERENCES_KEY = "zs_drive";
const DRIVE_API = "https://www.googleapis.com/";
const AUTO_SYNC_INTERVAL = 24 * 60 * 60 * 1000;
const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim();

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

const hashBytes = (bytes) => SparkMD5.ArrayBuffer.hash(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
);

const formatDriveError = (error) => {
  const code = error?.code || error?.error || error?.type;
  const message = error?.message || error?.error_description;
  if (code && message) return `${code}: ${message}`;
  if (message) return message;
  if (code) return String(code);
  return typeof error === "string" && error ? error : "Google Drive operation failed.";
};

const isPlaceholderClientId = (clientId) =>
  !clientId || /(?:placeholder|your[-_ ]?client|replace[-_ ]?me|example)/i.test(clientId) ||
  /[<>]/.test(clientId);

export const useDriveSync = ({
  canSync = () => true,
  platform = "web",
  flash = () => {},
  clock = Date,
  rawExtras,
  rawBacklog,
  rawMedications,
  done,
  skipped,
  taken,
  freq,
  shift,
  consultState,
  off,
  compact,
  snz,
  dis,
  remDef,
  baseCur,
  autoRead,
  restS,
  restE,
  rawLedger,
  budget,
  creditOpen,
  mCredit,
  rawHabits,
  rawGoals,
  surplus,
  notifOn,
  rawNotifLog,
  rawChecks,
  rawNotifs,
  touched,
  creditPaid,
  fontSize,
  profile,
  emg,
  rawVitals,
  syncRecords,
}) => {
  const [dv, setDv] = useState(readDrivePreferences);
  const [dOpen, setDOpen] = useState(false);
  const [dBusy, setDBusy] = useState(false);
  const [dErr, setDErr] = useState("");
  const [connected, setConnected] = useState(false);
  const [identityReady, setIdentityReady] = useState(false);
  const tok = useRef(null);
  const tokenClient = useRef(null);
  const syncRef = useRef(null);
  const clockRef = useRef(clock);
  clockRef.current = clock;
  const syncRunning = useRef(false);
  const maintenanceRunning = useRef(false);
  const idleResolvers = useRef([]);
  const cancelled = useRef(false);

  const notifyIdle = () => {
    if (syncRunning.current || maintenanceRunning.current) return;
    while (idleResolvers.current.length) idleResolvers.current.shift()();
  };
  const waitForIdle = useCallback(() => {
    if (!syncRunning.current && !maintenanceRunning.current) return Promise.resolve();
    return new Promise((resolve) => idleResolvers.current.push(resolve));
  }, []);
  const patchDv = useCallback((patch) => setDv((value) => {
    const next = { ...value, ...patch };
    try {
      localStorage.setItem(DRIVE_PREFERENCES_KEY, JSON.stringify(next));
    } catch (error) {
      setDErr("Drive preferences could not be saved: " + (error.message || "storage unavailable"));
    }
    return next;
  }), []);
  const saveResult = (result, last = null) => {
    const next = {
      ...readDrivePreferences(),
      ...(last ? { last, lastSuccessful: last } : {}),
      lastResult: result,
    };
    localStorage.setItem(DRIVE_PREFERENCES_KEY, JSON.stringify(next));
    setDv(next);
  };

  const runSync = async () => {
    if (syncRunning.current || maintenanceRunning.current) {
      setDErr("A Drive sync or local cleanup is already in progress.");
      return false;
    }
    if (canSync() !== true) {
      setDErr("Sync is unavailable while the app is locked or hydrating.");
      return false;
    }
    if (platform === "ios") {
      setDErr("Google Drive sync is unavailable on iOS. Use iCloud backup instead.");
      return false;
    }
    if (!tok.current || tok.current.expiresAt <= clock.getTime()) {
      setDErr("Google sign-in is required before syncing Google Drive.");
      return false;
    }

    syncRunning.current = true;
    cancelled.current = false;
    setDBusy(true);
    setDErr("");
    try {
      const token = tok.current.accessToken;
      if (canSync() !== true || cancelled.current) throw new Error("Sync was cancelled because the vault is locking.");
      patchDv({ linked: true });

      const watermark = await getSyncJournalWatermark();
      if (watermark.count === 0) {
        saveResult({ status: "idle", message: "There are no local changes to back up.", pushed: 0 });
        return { status: "idle", pushed: 0 };
      }

      const transport = createDriveSnapshotTransport({
        getToken: async () => token,
        onAuthError: () => {
          if (tok.current) tok.current.expiresAt = 0;
        },
      });
      const remote = await transport.find();

      if (canSync() !== true || cancelled.current) throw new Error("Sync was cancelled because the vault is locking.");
      const snapshot = await exportDbSnapshot();
      const bytes = serializeSnapshot(snapshot);
      const md5 = hashBytes(bytes);
      if (!remote || remote.md5Checksum !== md5) {
        await transport.upload({
          file: remote,
          bytes,
          md5,
        });
      }
      if (canSync() !== true || cancelled.current) throw new Error("Sync was cancelled because the vault is locking.");

      const syncedAt = clock.getTime();
      await markSnapshotSynced(watermark.maxSeq, syncedAt);
      saveResult({
        status: "synced",
        message: "Drive backup updated.",
        pushed: remote?.md5Checksum === md5 ? 0 : 1,
      }, syncedAt);
      flash("Saved backup to Google Drive");
      return { status: "synced", pushed: remote?.md5Checksum === md5 ? 0 : 1 };
    } catch (error) {
      console.error("Google Drive sync failed", error);
      const message = formatDriveError(error);
      setDErr(message);
      try {
        saveResult({ status: "error", message });
      } catch (storageError) {
        setDErr(`${message}; sync status could not be saved: ${storageError.message || "storage unavailable"}`);
      }
      return false;
    } finally {
      syncRunning.current = false;
      setDBusy(false);
      notifyIdle();
    }
  };

  const sync = async () => {
    try {
      return await requestSyncLock(() => runSync());
    } catch (error) {
      console.error("Could not acquire the Google Drive sync lock", error);
      setDErr(formatDriveError(error));
      return false;
    }
  };
  syncRef.current = sync;

  const reportSignInError = useCallback((error) => {
    console.error("Google Identity Services sign-in failed", error);
    setDErr(formatDriveError(error));
  }, []);

  useEffect(() => {
    if (!dOpen || platform === "ios") {
      tokenClient.current = null;
      setIdentityReady(false);
      return undefined;
    }

    let active = true;
    tokenClient.current = null;
    setIdentityReady(false);
    if (isPlaceholderClientId(CLIENT_ID)) {
      setDErr("Missing VITE_GOOGLE_CLIENT_ID in .env.local");
      return undefined;
    }

    loadGoogleIdentity().then((google) => {
      if (!active) return;
      tokenClient.current = google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: DRIVE_SCOPE,
        callback: (response) => {
          if (!active) return;
          if (response?.error) {
            reportSignInError({
              ...response,
              code: response.error,
              message: response.error_description || response.error,
            });
            return;
          }
          if (typeof response?.access_token !== "string" || !response.access_token) {
            reportSignInError(new Error("Google sign-in did not return an access token."));
            return;
          }

          const expiresIn = Number(response.expires_in);
          tok.current = {
            accessToken: response.access_token,
            expiresAt: clockRef.current.getTime() +
              (Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 3600) * 1000,
          };
          setConnected(true);
          patchDv({ linked: true });
          setDErr("");
          syncRef.current();
        },
        error_callback: (error) => {
          if (active) reportSignInError(error);
        },
      });
      setIdentityReady(true);
    }).catch((error) => {
      if (!active) return;
      console.error("Could not load Google Identity Services", error);
      setDErr(formatDriveError(error));
    });

    return () => {
      active = false;
      tokenClient.current = null;
    };
  }, [dOpen, platform, patchDv, reportSignInError]);

  const connectOrSync = () => {
    if (platform === "ios") return;
    if (dBusy) return;
    if (tok.current && tok.current.expiresAt > clock.getTime() + 30000) {
      syncRef.current();
      return;
    }
    if (!tokenClient.current) {
      setDErr(identityReady
        ? "Google sign-in is unavailable. Close and reopen this sheet to retry."
        : "Google sign-in is still loading. Try again in a moment.");
      return;
    }
    setDErr("");
    try {
      tokenClient.current.requestAccessToken({ prompt: "consent" });
    } catch (error) {
      reportSignInError(error);
    }
  };

  const disconnect = async () => {
    if (syncRunning.current || maintenanceRunning.current) {
      setDErr("Wait for the current Drive operation to finish before disconnecting.");
      return false;
    }
    maintenanceRunning.current = true;
    setDBusy(true);
    setDErr("");
    let revocationFailed = false;
    try {
      const token = tok.current?.accessToken;
      tok.current = null;
      setConnected(false);
      patchDv({ linked: false, auto: false });
      if (token) {
        try {
          const response = await fetch(DRIVE_API + "oauth2/revoke?token=" + encodeURIComponent(token), { method: "POST" });
          if (!response.ok) throw new Error(`Google returned ${response.status}.`);
        } catch {
          revocationFailed = true;
          setDErr("Disconnected on this device, but Google could not confirm token revocation.");
        }
      }
      return !revocationFailed;
    } catch (error) {
      console.error("Google Drive disconnect failed", error);
      setDErr(formatDriveError(error));
      return false;
    } finally {
      maintenanceRunning.current = false;
      setDBusy(false);
      notifyIdle();
    }
  };

  const cancelForVaultLock = useCallback(() => {
    cancelled.current = true;
    tok.current = null;
    setConnected(false);
  }, []);
  const mins = dv.last ? Math.floor((clock.getTime() - dv.last) / 60000) : 0;
  const status = connected
    ? "Connected to Google Drive • Synced " + (dv.last ? (mins < 1 ? "just now" : mins + " min ago") : "not yet")
    : dv.linked ? "Linked to Google Drive • Sign in again to sync" : "Not connected to Google Drive";

  useEffect(() => {
    if (platform === "ios" || !connected || !dv.linked ||
        dv.auto === false || canSync() !== true || !dv.last) {
      return undefined;
    }
    const syncIfDue = () => {
      if (document.visibilityState !== "hidden" &&
          Date.now() - dv.last >= AUTO_SYNC_INTERVAL && !syncRunning.current &&
          tok.current && tok.current.expiresAt > Date.now()) {
        syncRef.current();
      }
    };
    const timer = setTimeout(syncIfDue, Math.max(0, AUTO_SYNC_INTERVAL - (Date.now() - dv.last)));
    window.addEventListener("focus", syncIfDue);
    document.addEventListener("visibilitychange", syncIfDue);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", syncIfDue);
      document.removeEventListener("visibilitychange", syncIfDue);
    };
  }, [
    platform, connected, dv.linked, dv.auto, dv.last, canSync, syncRecords,
    rawExtras, rawBacklog, rawMedications, done, skipped, taken, freq, shift,
    consultState, off, compact, snz, dis, remDef, baseCur, autoRead, restS, restE,
    rawLedger, budget, creditOpen, mCredit, rawHabits, rawGoals, surplus, notifOn,
    rawNotifLog, rawChecks, rawNotifs, touched, creditPaid, fontSize, profile, emg, rawVitals,
  ]);

  return {
    open: dOpen,
    setOpen: setDOpen,
    connected,
    status,
    busy: dBusy,
    error: dErr,
    lastSyncedAt: dv.lastSuccessful ?? dv.last,
    lastResult: dv.lastResult,
    linked: dv.linked,
    autoSync: dv.auto !== false,
    sync,
    connectOrSync,
    identityReady,
    toggleAuto: () => patchDv({ auto: dv.auto === false }),
    disconnect,
    close: () => setDOpen(false),
    waitForIdle,
    cancelForVaultLock,
  };
};
