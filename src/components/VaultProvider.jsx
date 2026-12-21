import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Eye, EyeOff, LoaderCircle, LockKeyhole } from "lucide-react";
import { LS_KEY } from "../lib/storage";
import { clearImages, setImageKeyProvider } from "../lib/imageStore";
import { readBackupFile } from "../lib/backupData";
import { changeSecret, isSealed, sealJson, unsealJson } from "../lib/vault";
import {
  createVisibilityAutoLockController,
  readVaultAutoLockMinutes,
  VAULT_AUTO_LOCK_KEY,
  VAULT_AUTO_LOCK_OPTIONS,
} from "../lib/vaultAutoLock";
import {
  isSealedRecord,
  recoverInterruptedVaultMigration,
  unlockVaultRecord,
} from "../lib/vaultStorage";

const VaultContext = createContext(null);

const VAULT_THEME_KEY = "zs_theme";
const VAULT_THEMES = new Set(["light", "dark", "oled"]);

const VAULT_PALETTES = {
  light: {
    background: "#F5F7FB",
    card: "#FFFFFF",
    text: "#0F172A",
    secondary: "#475569",
    muted: "#64748B",
    border: "rgba(15,23,42,.12)",
    accent: "#2563EB",
    accentTint: "rgba(37,99,235,.11)",
    error: "#DC2626",
    errorTint: "rgba(220,38,38,.10)",
    colorScheme: "light",
  },
  dark: {
    background: "#0D0F12",
    card: "#181D24",
    text: "#F3F5F7",
    secondary: "#8A93A3",
    muted: "#5C6472",
    border: "#22272E",
    accent: "#0084FF",
    accentTint: "rgba(0,132,255,.16)",
    error: "#EF4444",
    errorTint: "rgba(239,68,68,.12)",
    colorScheme: "dark",
  },
  oled: {
    background: "#000000",
    card: "#0E0E10",
    text: "#F3F5F7",
    secondary: "#9AA3B2",
    muted: "#6B7380",
    border: "#1C1C20",
    accent: "#2B9BFF",
    accentTint: "rgba(43,155,255,.16)",
    error: "#EF4444",
    errorTint: "rgba(239,68,68,.12)",
    colorScheme: "dark",
  },
};

export const resolveVaultUnlockTheme = (
  storage = globalThis.localStorage,
  matchMedia = globalThis.matchMedia,
) => {
  try {
    const saved = storage?.getItem(VAULT_THEME_KEY);
    if (VAULT_THEMES.has(saved)) return saved;
  } catch {
    // Fall through to the system preference.
  }
  try {
    return matchMedia?.("(prefers-color-scheme: dark)")?.matches ? "dark" : "light";
  } catch {
    return "dark";
  }
};

export const getVaultDelaySeconds = (attempt) =>
  attempt >= 15 ? 30 : attempt >= 10 ? 10 : attempt >= 5 ? 5 : 0;

export const classifyVaultUnlockError = (error) => {
  const message = String(error?.message || "");
  const corrupted = error?.name !== "OperationError"
    && (message.startsWith("Invalid") || message.startsWith("Encrypted application data"));
  return corrupted
    ? "This vault could not be read. Restore from a backup."
    : "Wrong passphrase. Try again.";
};

export const restoreVaultBackupFile = async (
  file,
  storage = globalThis.localStorage,
  reload = () => globalThis.location.reload(),
) => {
  const text = await readBackupFile(file);
  const backup = JSON.parse(text);
  if (!backup || typeof backup !== "object" || Array.isArray(backup)) {
    throw new Error("Invalid backup");
  }
  storage.setItem(LS_KEY, JSON.stringify(backup));
  reload();
};

export const eraseVaultDeviceData = async (
  clearImagesImpl = clearImages,
  storage = globalThis.localStorage,
  reload = () => globalThis.location.reload(),
) => {
  await clearImagesImpl();
  storage.clear();
  reload();
};

const VaultStatusScreen = ({ palette, children }) => (
  <main
    role="status"
    style={{
      minHeight: "100vh",
      display: "grid",
      placeItems: "center",
      padding: 24,
      background: palette.background,
      color: palette.text,
      colorScheme: palette.colorScheme,
      fontFamily: 'Inter Variable, Inter, system-ui, sans-serif',
    }}
  >
    <p style={{ color: palette.secondary }}>{children}</p>
  </main>
);

export const VaultUnlockScreen = ({
  theme = "dark",
  onUnlock,
  onRestore,
  onErase,
}) => {
  const palette = VAULT_PALETTES[theme] || VAULT_PALETTES.dark;
  const [secret, setSecret] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shake, setShake] = useState(0);
  const [delayUntil, setDelayUntil] = useState(0);
  const [delayRemaining, setDelayRemaining] = useState(0);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [eraseOpen, setEraseOpen] = useState(false);
  const [eraseText, setEraseText] = useState("");
  const [recoveryError, setRecoveryError] = useState("");
  const inputRef = useRef(null);
  const wrongAttemptsRef = useRef(0);

  useEffect(() => {
    if (!delayUntil) return undefined;
    const update = () => {
      const remaining = Math.max(0, Math.ceil((delayUntil - Date.now()) / 1000));
      setDelayRemaining(remaining);
      if (!remaining) setDelayUntil(0);
    };
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [delayUntil]);

  const focusInput = () => {
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy || delayUntil) return;
    if (!secret) {
      setError("Enter your passphrase");
      setShake((value) => value + 1);
      focusInput();
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onUnlock(secret);
      wrongAttemptsRef.current = 0;
    } catch (unlockError) {
      wrongAttemptsRef.current += 1;
      const attempts = wrongAttemptsRef.current;
      setError(classifyVaultUnlockError(unlockError));
      setShake((value) => value + 1);
      const delay = getVaultDelaySeconds(attempts);
      if (delay) {
        setDelayUntil(Date.now() + delay * 1000);
        setDelayRemaining(delay);
      }
      focusInput();
    } finally {
      setBusy(false);
    }
  };

  const restore = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setRecoveryError("");
    try {
      await onRestore(file);
    } catch {
      setRecoveryError("The backup file could not be restored.");
    }
  };

  const erase = async () => {
    if (eraseText !== "ERASE") return;
    setRecoveryError("");
    try {
      await onErase();
    } catch {
      setRecoveryError("This device's data could not be erased.");
    }
  };

  const disabled = busy || delayRemaining > 0;
  const inputStyle = {
    width: "100%",
    minHeight: 48,
    padding: "0 46px 0 14px",
    border: `1px solid ${error ? palette.error : palette.border}`,
    borderRadius: 12,
    background: palette.card,
    color: palette.text,
    colorScheme: palette.colorScheme,
    outline: "none",
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: 24,
        background: palette.background,
        color: palette.text,
        colorScheme: palette.colorScheme,
        fontFamily: 'Inter Variable, Inter, system-ui, sans-serif',
      }}
    >
      <style>{`
        @keyframes zsVaultShake { 0%,100% { transform: translateX(0); } 25% { transform: translateX(-7px); } 75% { transform: translateX(7px); } }
        @keyframes zsVaultSpin { to { transform: rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) {
          .zs-vault-shake, .zs-vault-spinner { animation: none !important; }
        }
      `}</style>
      <form
        key={shake}
        className={shake ? "zs-vault-shake" : ""}
        onSubmit={submit}
        style={{
          width: "100%",
          maxWidth: 390,
          padding: 28,
          border: `1px solid ${palette.border}`,
          borderRadius: 24,
          background: palette.card,
          boxShadow: theme === "light"
            ? "0 1px 2px rgba(15,23,42,.04), 0 12px 32px rgba(15,23,42,.08)"
            : "0 12px 32px rgba(0,0,0,.35)",
          animation: shake ? "zsVaultShake .38s" : "none",
        }}
      >
        <div style={{ display: "grid", placeItems: "center", marginBottom: 18 }}>
          <div style={{
            width: 64,
            height: 64,
            display: "grid",
            placeItems: "center",
            borderRadius: "50%",
            background: palette.accentTint,
            color: palette.accent,
          }}>
            <LockKeyhole aria-hidden="true" size={28} strokeWidth={1.75} />
          </div>
        </div>
        <h1 style={{ margin: 0, textAlign: "center", color: palette.text, fontSize: 24, fontWeight: 700 }}>
          Unlock ZenSchedule
        </h1>
        <p style={{ margin: "8px 0 22px", textAlign: "center", color: palette.secondary, fontSize: 14 }}>
          Enter your vault passphrase
        </p>
        <label htmlFor="vault-passphrase" style={{ display: "block", marginBottom: 8, color: palette.secondary, fontSize: 13, fontWeight: 600 }}>
          Passphrase
        </label>
        <div style={{ position: "relative" }}>
          <input
            ref={inputRef}
            id="vault-passphrase"
            autoComplete="current-password"
            autoFocus
            disabled={disabled}
            onChange={(event) => setSecret(event.target.value)}
            placeholder="Enter passphrase"
            style={inputStyle}
            type={visible ? "text" : "password"}
            value={secret}
          />
          <button
            type="button"
            aria-label={visible ? "Hide passphrase" : "Show passphrase"}
            disabled={disabled}
            onClick={() => setVisible((value) => !value)}
            style={{
              position: "absolute",
              right: 4,
              top: 4,
              width: 40,
              height: 40,
              minWidth: 40,
              minHeight: 40,
              border: 0,
              borderRadius: 10,
              background: "transparent",
              color: palette.secondary,
              cursor: disabled ? "not-allowed" : "pointer",
            }}
          >
            {visible ? <EyeOff aria-hidden="true" size={20} /> : <Eye aria-hidden="true" size={20} />}
          </button>
        </div>
        {error && (
          <p
            role="alert"
            aria-live="polite"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              margin: "10px 0 0",
              color: palette.error,
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            <AlertCircle aria-hidden="true" size={17} />
            {error}
          </p>
        )}
        {delayRemaining > 0 && (
          <p style={{ margin: "8px 0 0", color: palette.secondary, fontSize: 13 }}>
            Try again in {delayRemaining}s
          </p>
        )}
        <button
          type="submit"
          disabled={disabled}
          style={{
            width: "100%",
            minHeight: 48,
            marginTop: 18,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            border: 0,
            borderRadius: 12,
            background: palette.accent,
            color: "#FFFFFF",
            fontSize: 15,
            fontWeight: 700,
            cursor: disabled ? "not-allowed" : "pointer",
            opacity: disabled ? .72 : 1,
          }}
        >
          {busy && <LoaderCircle className="zs-vault-spinner" aria-hidden="true" size={19} style={{ animation: "zsVaultSpin .8s linear infinite" }} />}
          {busy ? "Unlocking…" : "Unlock"}
        </button>
        <button
          type="button"
          onClick={() => setForgotOpen((value) => !value)}
          style={{
            display: "block",
            margin: "14px auto 0",
            minHeight: 44,
            border: 0,
            background: "transparent",
            color: palette.accent,
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          Forgot passphrase?
        </button>
        {forgotOpen && (
          <div style={{ marginTop: 8, padding: 14, borderRadius: 12, background: palette.accentTint }}>
            <p style={{ margin: 0, color: palette.secondary, fontSize: 13, lineHeight: 1.5 }}>
              A forgotten passphrase cannot be recovered. Restore from a backup file or erase this device's data.
            </p>
            <label style={{ display: "block", marginTop: 12, color: palette.accent, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
              Restore from backup file
              <input type="file" accept=".json,application/json" hidden onChange={restore} />
            </label>
            <button
              type="button"
              onClick={() => setEraseOpen(true)}
              style={{ marginTop: 10, minHeight: 44, border: 0, background: "transparent", color: palette.error, fontSize: 13, fontWeight: 700 }}
            >
              Erase this device's data
            </button>
            {eraseOpen && (
              <div style={{ marginTop: 10 }}>
                <label htmlFor="vault-erase-confirm" style={{ display: "block", marginBottom: 6, color: palette.secondary, fontSize: 12 }}>
                  Type ERASE to confirm
                </label>
                <input
                  id="vault-erase-confirm"
                  value={eraseText}
                  onChange={(event) => setEraseText(event.target.value)}
                  style={{ ...inputStyle, padding: "0 12px" }}
                />
                <button
                  type="button"
                  disabled={eraseText !== "ERASE"}
                  onClick={erase}
                  style={{ width: "100%", minHeight: 44, marginTop: 8, border: 0, borderRadius: 10, background: palette.error, color: "#FFFFFF", fontWeight: 700 }}
                >
                  Erase permanently
                </button>
              </div>
            )}
            {recoveryError && <p role="alert" style={{ margin: "10px 0 0", color: palette.error, fontSize: 12 }}>{recoveryError}</p>}
          </div>
        )}
      </form>
    </main>
  );
};

export const isVaultRecord = isSealedRecord;

export const clearVaultSession = (sessionRef) => {
  sessionRef.current = { dek: null, meta: null, enabled: false };
};

export const canAccessVaultSession = (statusRef, sessionRef) =>
  statusRef.current === "ready" &&
  (!sessionRef.current.enabled || !!sessionRef.current.dek);

export const readVaultValue = async (key, fallback, session) => {
  const raw = localStorage.getItem(key);
  if (raw == null) return fallback;

  const value = JSON.parse(raw);
  if (!session.active) return value;
  if (!isSealed(value)) return value;
  if (key === LS_KEY && !isVaultRecord(value)) {
    throw new Error("Encrypted application data has invalid vault metadata.");
  }
  return unsealJson(session.dek, value);
};

export const lockVaultSession = async ({ sessionRef, flush, readRecord }) => {
  const session = sessionRef.current;
  if (!session.enabled || !session.dek) return null;
  if (typeof flush !== "function") {
    throw new Error("The vault save handler is unavailable; the vault was not locked.");
  }
  await flush();
  const record = readRecord();
  if (!isVaultRecord(record)) {
    throw new Error("The saved vault record could not be verified; the vault was not locked.");
  }
  sessionRef.current = { dek: null, meta: record.meta, enabled: true };
  return record;
};

export const writeVaultValue = async (key, value, session) => {
  let stored = value;
  if (session.active) {
    const box = await sealJson(session.dek, value);
    if (key === LS_KEY) {
      if (!session.meta) throw new Error("Vault metadata is unavailable.");
      stored = { ...box, meta: session.meta };
    } else {
      stored = box;
    }
  }
  localStorage.setItem(key, JSON.stringify(stored));
};

export const useVault = () => useContext(VaultContext);

export const VaultProvider = ({ children }) => {
  const [status, setStatus] = useState("checking");
  const [record, setRecord] = useState(null);
  const [initialData, setInitialData] = useState(null);
  const [dek, setDek] = useState(null);
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState("");
  const [unlockTheme, setUnlockTheme] = useState(resolveVaultUnlockTheme);
  const [autoLockMinutes, setAutoLockMinutesState] = useState(readVaultAutoLockMinutes);
  const [autoLockError, setAutoLockError] = useState("");
  const writeQueue = useRef(Promise.resolve());
  const sessionRef = useRef({ dek: null, meta: null, enabled: false });
  const statusRef = useRef(status);
  statusRef.current = status;
  const beforeLockRef = useRef(null);
  const imageKeyProvider = useCallback(() => ({
    enabled: sessionRef.current.enabled,
    key: sessionRef.current.dek,
  }), []);

  useEffect(() => {
    const media = globalThis.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media || !media.addEventListener) return undefined;
    const update = () => setUnlockTheme(resolveVaultUnlockTheme());
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    setImageKeyProvider(imageKeyProvider);
    return () => setImageKeyProvider(null);
  }, [imageKeyProvider]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        await recoverInterruptedVaultMigration(localStorage);
      } catch (loadError) {
        console.error("Could not recover interrupted vault migration:", loadError);
        if (active) {
          setError("Could not recover interrupted encryption. Saved data was left unchanged.");
          setStatus("error");
        }
        return;
      }

      let raw;
      try {
        raw = localStorage.getItem(LS_KEY);
      } catch (loadError) {
        console.error("Could not read saved data:", loadError);
        if (active) {
          setError("Saved data could not be read. It was left unchanged.");
          setStatus("error");
        }
        return;
      }

      let stored;
      try {
        stored = raw == null ? null : JSON.parse(raw);
      } catch (loadError) {
        console.error("Could not parse saved data:", loadError);
        if (active) {
          setError("Saved data is invalid and was left unchanged.");
          setStatus("error");
        }
        return;
      }

      if (isSealed(stored)) {
        if (!isVaultRecord(stored)) {
          if (active) {
            setError("This vault could not be read. Restore from a backup.");
            setStatus("error");
          }
        } else if (active) {
          sessionRef.current = { dek: null, meta: stored.meta, enabled: true };
          setImageKeyProvider(imageKeyProvider);
          setRecord(stored);
          setStatus("locked");
        }
      } else if (active) {
        sessionRef.current = { dek: null, meta: null, enabled: false };
        setImageKeyProvider(imageKeyProvider);
        setInitialData(stored || null);
        setStatus("ready");
      }
    };
    void load();
    return () => { active = false; };
  }, [imageKeyProvider]);

  const readValue = useCallback((key, fallback) => {
    const session = sessionRef.current;
    return readVaultValue(key, fallback, { active: !!session.dek, ...session });
  }, []);
  const writeValue = useCallback((key, value) => {
    const operation = writeQueue.current.then(() => {
      const currentSession = sessionRef.current;
      return writeVaultValue(key, value, { active: !!currentSession.dek, ...currentSession });
    });
    writeQueue.current = operation.catch(() => {});
    return operation;
  }, []);
  const registerBeforeLock = useCallback((handler) => {
    beforeLockRef.current = handler;
    return () => {
      if (beforeLockRef.current === handler) beforeLockRef.current = null;
    };
  }, []);
  const updateAutoLockMinutes = useCallback((value) => {
    const minutes = Number(value);
    if (!VAULT_AUTO_LOCK_OPTIONS.includes(minutes)) {
      setAutoLockError("Choose a supported vault auto-lock time.");
      return false;
    }
    try {
      localStorage.setItem(VAULT_AUTO_LOCK_KEY, String(minutes));
      setAutoLockMinutesState(minutes);
      setAutoLockError("");
      return true;
    } catch (saveError) {
      setAutoLockError("Vault auto-lock preference could not be saved: " +
        (saveError.message || "storage unavailable"));
      return false;
    }
  }, []);
  const canAccess = useCallback(() =>
    canAccessVaultSession(statusRef, sessionRef), []);
  const lockVault = useCallback(async () => {
    if (!sessionRef.current.enabled || !sessionRef.current.dek) return false;
    if (statusRef.current === "locking") return false;

    statusRef.current = "locking";
    setStatus("locking");
    setAutoLockError("");
    try {
      const activeRecord = await lockVaultSession({
        sessionRef,
        flush: beforeLockRef.current,
        readRecord: () => {
          const raw = localStorage.getItem(LS_KEY);
          if (raw == null) throw new Error("The saved vault record is missing.");
          return JSON.parse(raw);
        },
      });
      if (!activeRecord) {
        statusRef.current = "ready";
        setStatus("ready");
        return false;
      }
      setImageKeyProvider(imageKeyProvider);
      setRecord(activeRecord);
      setDek(null);
      setMeta(activeRecord.meta);
      setInitialData(undefined);
      setError("");
      statusRef.current = "locked";
      setStatus("locked");
      return true;
    } catch (lockError) {
      console.error("Could not lock encrypted data:", lockError);
      statusRef.current = "ready";
      setAutoLockError("Could not save your latest changes. The vault remains unlocked. " +
        (lockError.message || "Storage unavailable."));
      setStatus("ready");
      return false;
    }
  }, [imageKeyProvider]);
  useEffect(() => {
    if (!sessionRef.current.enabled || !dek) return undefined;
    const controller = createVisibilityAutoLockController({
      minutes: autoLockMinutes,
      lock: lockVault,
    });
    const onVisibilityChange = () => {
      controller.visibilityChanged(document.visibilityState === "hidden");
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    onVisibilityChange();
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      controller.dispose();
    };
  }, [autoLockMinutes, dek, lockVault]);
  const activateVault = useCallback(({ dek: activeDek, meta: activeMeta, record: activeRecord, state }) => {
    sessionRef.current = { dek: activeDek, meta: activeMeta, enabled: true };
    setImageKeyProvider(imageKeyProvider);
    setDek(activeDek);
    setMeta(activeMeta);
    setRecord(activeRecord);
    setInitialData(state);
    setError("");
    statusRef.current = "ready";
    setStatus("ready");
  }, [imageKeyProvider]);
  const changePassphrase = useCallback(async (oldPassphrase, newPassphrase) => {
    if (!sessionRef.current.enabled || !sessionRef.current.dek || !record) {
      throw new Error("The vault is not active.");
    }
    const originalRaw = localStorage.getItem(LS_KEY);
    if (originalRaw == null) throw new Error("The encrypted saved data is missing.");
    const changedMeta = await changeSecret(oldPassphrase, newPassphrase, record.meta);
    const candidate = { ...record, meta: changedMeta };
    const verified = await unlockVaultRecord(candidate, newPassphrase);
    if (JSON.stringify(verified.state) !== JSON.stringify(initialData)) {
      throw new Error("The changed vault data could not be verified.");
    }
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(candidate));
      const storedRaw = localStorage.getItem(LS_KEY);
      const stored = JSON.parse(storedRaw);
      const restored = await unlockVaultRecord(stored, newPassphrase);
      if (JSON.stringify(restored.state) !== JSON.stringify(initialData)) {
        throw new Error("The changed vault data could not be verified.");
      }
    } catch (error) {
      localStorage.setItem(LS_KEY, originalRaw);
      throw error;
    }
    sessionRef.current = { dek: sessionRef.current.dek, meta: changedMeta, enabled: true };
    setRecord(candidate);
    setMeta(changedMeta);
    setError("");
  }, [initialData, record]);
  const disableVault = useCallback((state) => {
    clearVaultSession(sessionRef);
    setImageKeyProvider(imageKeyProvider);
    setDek(null);
    setMeta(null);
    setRecord(null);
    setInitialData(state);
    setError("");
    statusRef.current = "ready";
    setStatus("ready");
  }, [imageKeyProvider]);
  const context = useMemo(() => ({
    active: !!dek,
    enabled: sessionRef.current.enabled,
    ready: status === "ready",
    canAccess,
    dek,
    initialData,
    meta,
    autoLockMinutes,
    autoLockError,
    setAutoLockMinutes: updateAutoLockMinutes,
    registerBeforeLock,
    readValue,
    writeValue,
    activateVault,
    changePassphrase,
    disableVault,
  }), [
    status, canAccess, dek, initialData, meta, autoLockMinutes, autoLockError,
    updateAutoLockMinutes, registerBeforeLock, readValue, writeValue, activateVault,
    changePassphrase, disableVault,
  ]);

  const unlock = async (secret) => {
    setError("");
    const { dek: openedDek, state: data } = await unlockVaultRecord(record, secret);
    sessionRef.current = { dek: openedDek, meta: record.meta, enabled: true };
    setImageKeyProvider(imageKeyProvider);
    setDek(openedDek);
    setMeta(record.meta);
    setInitialData(data);
    statusRef.current = "ready";
    setStatus("ready");
  };

  if (status === "checking") {
    return <VaultStatusScreen palette={VAULT_PALETTES[unlockTheme]}>Loading ZenSchedule…</VaultStatusScreen>;
  }
  if (status === "error") {
    return (
      <VaultStatusScreen palette={VAULT_PALETTES[unlockTheme]}>
        {error || "This vault could not be read. Restore from a backup."}
      </VaultStatusScreen>
    );
  }
  if (status === "locked") {
    return (
      <VaultUnlockScreen
        theme={unlockTheme}
        onUnlock={unlock}
        onRestore={(file) => restoreVaultBackupFile(file)}
        onErase={() => eraseVaultDeviceData()}
      />
    );
  }

  if (status === "locking") {
    return (
      <VaultContext.Provider value={context}>
        {children}
        <div className="fixed inset-0 z-[200] grid place-items-center bg-black/70" role="status">
          Saving changes and locking…
        </div>
      </VaultContext.Provider>
    );
  }

  return (
    <VaultContext.Provider value={context}>
      {autoLockError && <p className="fixed left-4 right-4 top-4 z-[210] rounded-lg bg-red-950 p-3 text-sm text-white" role="alert">{autoLockError}</p>}
      {children}
    </VaultContext.Provider>
  );
};
