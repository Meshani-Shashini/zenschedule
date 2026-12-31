import { useCallback, useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { GenericOAuth2 } from "@capacitor-community/generic-oauth2";
import SparkMD5 from "spark-md5";
import { exportDbSnapshot, getSyncJournalWatermark, markSnapshotSynced } from "../lib/db";
import {
  createSnapshotSalt,
  decryptSnapshot,
  deriveSnapshotKey,
  encryptSnapshot,
  getSnapshotSalt,
  snapshotKeyCheck,
  snapshotSaltFromString,
  snapshotSaltToString,
} from "../lib/driveSnapshot";
import {
  clearSecureDriveCredentials,
  getActiveSnapshotSalt,
  getSecureRefreshToken,
  getSecureSnapshotKey,
  setSecureRefreshToken,
  setSecureSnapshotKey,
} from "../lib/driveSecureStorage";
import { createDriveSnapshotTransport } from "../lib/driveSnapshotTransport";
import { requestSyncLock } from "../lib/syncLock";

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.appdata";
const DRIVE_PREFERENCES_KEY = "zs_drive";
const DRIVE_API = "https://www.googleapis.com/";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const REDIRECT_URL = "com.yourname.zenschedule:/";
const AUTO_SYNC_INTERVAL = 24 * 60 * 60 * 1000;
const CLIENT_IDS = {
  android: import.meta.env.VITE_GOOGLE_ANDROID_CLIENT_ID,
  ios: import.meta.env.VITE_GOOGLE_IOS_CLIENT_ID,
};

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

const tokenResult = (result) => {
  if (!result || typeof result.access_token !== "string" || !result.access_token) {
    throw new Error("Google sign-in did not return an access token.");
  }
  const expiresIn = Number(result.expires_in);
  return {
    accessToken: result.access_token,
    expiresAt: Date.now() + (Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 3600) * 1000,
    refreshToken: typeof result.refresh_token === "string" && result.refresh_token
      ? result.refresh_token
      : null,
  };
};

const nativeOAuthOptions = (clientId) => ({
  appId: clientId,
  authorizationBaseUrl: AUTH_ENDPOINT,
  accessTokenEndpoint: TOKEN_ENDPOINT,
  responseType: "code",
  redirectUrl: REDIRECT_URL,
  scope: DRIVE_SCOPE,
  pkceEnabled: true,
  additionalParameters: { access_type: "offline", prompt: "consent" },
  android: {
    appId: clientId,
    authorizationBaseUrl: AUTH_ENDPOINT,
    accessTokenEndpoint: TOKEN_ENDPOINT,
    responseType: "code",
    redirectUrl: REDIRECT_URL,
    scope: DRIVE_SCOPE,
    pkceEnabled: true,
    additionalParameters: { access_type: "offline", prompt: "consent" },
  },
  ios: {
    appId: clientId,
    authorizationBaseUrl: AUTH_ENDPOINT,
    accessTokenEndpoint: TOKEN_ENDPOINT,
    responseType: "code",
    redirectUrl: REDIRECT_URL,
    scope: DRIVE_SCOPE,
    pkceEnabled: true,
    additionalParameters: { access_type: "offline", prompt: "consent" },
  },
});

export const useDriveSync = ({
  canSync = () => true,
  platform = Capacitor.getPlatform(),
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
  const [drivePassphrasePrompt, setDrivePassphrasePrompt] = useState(false);
  const [drivePassphraseError, setDrivePassphraseError] = useState("");
  const [passphraseMode, setPassphraseMode] = useState("create");
  const tok = useRef(null);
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
  const patchDv = (patch) => setDv((value) => {
    const next = { ...value, ...patch };
    try {
      localStorage.setItem(DRIVE_PREFERENCES_KEY, JSON.stringify(next));
    } catch (error) {
      setDErr("Drive preferences could not be saved: " + (error.message || "storage unavailable"));
    }
    return next;
  });
  const saveResult = (result, last = null) => {
    const next = {
      ...readDrivePreferences(),
      ...(last ? { last, lastSuccessful: last } : {}),
      lastResult: result,
    };
    localStorage.setItem(DRIVE_PREFERENCES_KEY, JSON.stringify(next));
    setDv(next);
  };

  const getNativeToken = async () => {
    if (tok.current && tok.current.expiresAt > clock.getTime() + 60000) return tok.current;
    const clientId = CLIENT_IDS[platform];
    if (!clientId) {
      throw new Error(`Google ${platform} OAuth client ID is missing. Configure VITE_GOOGLE_${platform.toUpperCase()}_CLIENT_ID.`);
    }
    const refreshToken = await getSecureRefreshToken();
    if (refreshToken) {
      const refreshed = tokenResult(await GenericOAuth2.refreshToken({
        appId: clientId,
        accessTokenEndpoint: TOKEN_ENDPOINT,
        refreshToken,
        scope: DRIVE_SCOPE,
      }));
      if (refreshed.refreshToken) await setSecureRefreshToken(refreshed.refreshToken);
      tok.current = refreshed;
      return refreshed;
    }
    const authenticated = tokenResult(await GenericOAuth2.authenticate(nativeOAuthOptions(clientId)));
    if (authenticated.refreshToken) await setSecureRefreshToken(authenticated.refreshToken);
    tok.current = authenticated;
    return authenticated;
  };

  const getToken = async () => {
    if (platform !== "android" && platform !== "ios") {
      throw new Error("Encrypted Google Drive backup requires the native Android or iOS app.");
    }
    return (await getNativeToken()).accessToken;
  };

  const runSync = async (options = {}) => {
    const { recoverySecret = "" } = options && typeof options === "object" ? options : {};
    if (syncRunning.current || maintenanceRunning.current) {
      setDErr("A Drive sync or local cleanup is already in progress.");
      return false;
    }
    if (canSync() !== true) {
      setDErr("Sync is unavailable while the app is locked or hydrating.");
      return false;
    }
    if (platform !== "android" && platform !== "ios") {
      setDErr("Encrypted Google Drive backup requires the native Android or iOS app.");
      return false;
    }

    syncRunning.current = true;
    cancelled.current = false;
    setDBusy(true);
    setDErr("");
    try {
      const token = await getToken();
      if (canSync() !== true || cancelled.current) throw new Error("Sync was cancelled because the vault is locking.");
      patchDv({ linked: true });

      const watermark = await getSyncJournalWatermark();
      if (watermark.count === 0) {
        saveResult({ status: "idle", message: "There are no local changes to back up.", pushed: 0 });
        return { status: "idle", pushed: 0 };
      }

      const transport = createDriveSnapshotTransport({
        getToken: async () => token,
        onAuthError: () => { tok.current = null; },
      });
      const remote = await transport.find();
      let salt;
      let remoteBytes = null;
      if (remote?.appProperties?.vaultSalt) {
        salt = snapshotSaltFromString(remote.appProperties.vaultSalt);
      } else if (remote) {
        remoteBytes = await transport.readBytes(remote.id);
        salt = getSnapshotSalt(remoteBytes);
      } else {
        salt = await getActiveSnapshotSalt() || createSnapshotSalt();
      }

      let rawKey = await getSecureSnapshotKey(salt);
      if (!rawKey && !recoverySecret) {
        setPassphraseMode(remote ? "unlock" : "create");
        setDrivePassphrasePrompt(true);
        setDrivePassphraseError("");
        setDOpen(true);
        return false;
      }

      const requestRecoverySecret = () => {
        setPassphraseMode("unlock");
        setDrivePassphrasePrompt(true);
        setDrivePassphraseError("That recovery secret could not unlock this Drive snapshot. Try again.");
        setDOpen(true);
      };
      if (recoverySecret) {
        rawKey = await deriveSnapshotKey(recoverySecret, salt);
        if (remote) {
          const keyCheck = await snapshotKeyCheck(rawKey);
          if (remote.appProperties?.vaultKeyCheck) {
            if (remote.appProperties.vaultKeyCheck !== keyCheck) {
              requestRecoverySecret();
              return false;
            }
          } else {
            remoteBytes ||= await transport.readBytes(remote.id);
            try {
              await decryptSnapshot(remoteBytes, rawKey);
            } catch {
              requestRecoverySecret();
              return false;
            }
          }
        }
        await setSecureSnapshotKey(salt, rawKey);
      } else if (remote) {
        const keyCheck = await snapshotKeyCheck(rawKey);
        if (remote.appProperties?.vaultKeyCheck) {
          if (remote.appProperties.vaultKeyCheck !== keyCheck) {
            requestRecoverySecret();
            return false;
          }
        } else {
          remoteBytes ||= await transport.readBytes(remote.id);
          try {
            await decryptSnapshot(remoteBytes, rawKey);
          } catch {
            requestRecoverySecret();
            return false;
          }
        }
      }

      if (canSync() !== true || cancelled.current) throw new Error("Sync was cancelled because the vault is locking.");
      const snapshot = await exportDbSnapshot();
      const encrypted = await encryptSnapshot(snapshot, rawKey, salt);
      const md5 = hashBytes(encrypted);
      const keyCheck = await snapshotKeyCheck(rawKey);
      if (!remote || remote.md5Checksum !== md5) {
        await transport.upload({
          file: remote,
          bytes: encrypted,
          md5,
          salt: snapshotSaltToString(salt),
          keyCheck,
        });
      }
      if (canSync() !== true || cancelled.current) throw new Error("Sync was cancelled because the vault is locking.");

      const syncedAt = clock.getTime();
      await markSnapshotSynced(watermark.maxSeq, syncedAt);
      saveResult({
        status: "synced",
        message: "Encrypted Drive snapshot updated.",
        pushed: remote?.md5Checksum === md5 ? 0 : 1,
      }, syncedAt);
      setDrivePassphrasePrompt(false);
      setDrivePassphraseError("");
      flash("Saved encrypted backup to Google Drive");
      return { status: "synced", pushed: remote?.md5Checksum === md5 ? 0 : 1 };
    } catch (error) {
      const message = error?.message || "Drive snapshot sync failed.";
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

  const sync = async (options = {}) => {
    try {
      return await requestSyncLock(() => runSync(options));
    } catch (error) {
      setDErr(error.message || "Could not acquire the sync lock.");
      return false;
    }
  };
  const syncRef = useRef(sync);
  syncRef.current = sync;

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
      const token = tok.current?.accessToken || await getSecureRefreshToken();
      tok.current = null;
      await clearSecureDriveCredentials();
      if (token) {
        try {
          const response = await fetch(DRIVE_API + "oauth2/revoke?token=" + encodeURIComponent(token), { method: "POST" });
          if (!response.ok) throw new Error(`Google returned ${response.status}.`);
        } catch {
          revocationFailed = true;
          setDErr("Disconnected on this device, but Google could not confirm token revocation.");
        }
      }
      patchDv({ linked: false, auto: false });
      return !revocationFailed;
    } catch (error) {
      setDErr(error.message || "Google Drive credentials could not be removed.");
      return false;
    } finally {
      maintenanceRunning.current = false;
      setDBusy(false);
      notifyIdle();
    }
  };

  const submitDrivePassphrase = (secret) => {
    setDrivePassphraseError("");
    sync({ recoverySecret: secret });
  };
  const cancelDrivePassphrase = () => {
    setDrivePassphrasePrompt(false);
    setDrivePassphraseError("");
  };
  const cancelForVaultLock = useCallback(() => {
    cancelled.current = true;
    tok.current = null;
    setDrivePassphrasePrompt(false);
  }, []);
  const connected = !!(tok.current && tok.current.expiresAt > clock.getTime());
  const mins = dv.last ? Math.floor((clock.getTime() - dv.last) / 60000) : 0;
  const status = connected
    ? "Connected to Google Drive • Synced " + (dv.last ? (mins < 1 ? "just now" : mins + " min ago") : "not yet")
    : dv.linked ? "Linked to Google Drive • Sign in again to sync" : "Not connected to Google Drive";

  useEffect(() => {
    if ((platform !== "android" && platform !== "ios") || !dv.linked ||
        dv.auto === false || canSync() !== true || !dv.last) {
      return undefined;
    }
    const syncIfDue = () => {
      if (document.visibilityState !== "hidden" &&
          Date.now() - dv.last >= AUTO_SYNC_INTERVAL && !syncRunning.current) {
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
    platform, dv.linked, dv.auto, dv.last, canSync, syncRecords,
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
    toggleAuto: () => patchDv({ auto: dv.auto === false }),
    disconnect,
    passphrasePrompt: drivePassphrasePrompt,
    passphraseMode,
    passphraseError: drivePassphraseError,
    submitPassphrase: submitDrivePassphrase,
    cancelPassphrase: cancelDrivePassphrase,
    close: () => setDOpen(false),
    waitForIdle,
    cancelForVaultLock,
  };
};
