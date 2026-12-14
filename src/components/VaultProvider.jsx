import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { LS_KEY } from "../lib/storage";
import { setImageKeyProvider } from "../lib/imageStore";
import { isSealed, sealJson, unsealJson } from "../lib/vault";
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

export const isVaultRecord = isSealedRecord;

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
  const [secret, setSecret] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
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
          const loadError = new Error("Encrypted application data has invalid vault metadata.");
          if (active) {
            setError(loadError.message);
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
    statusRef.current === "ready" &&
    (!sessionRef.current.enabled || !!sessionRef.current.dek), []);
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
      setSecret("");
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
  }), [
    status, canAccess, dek, initialData, meta, autoLockMinutes, autoLockError,
    updateAutoLockMinutes, registerBeforeLock, readValue, writeValue, activateVault,
  ]);

  const unlock = async (event) => {
    event.preventDefault();
    if (!secret || busy) return;
    setBusy(true);
    setError("");
    try {
      const { dek: openedDek, state: data } = await unlockVaultRecord(record, secret);
      sessionRef.current = { dek: openedDek, meta: record.meta, enabled: true };
      setImageKeyProvider(imageKeyProvider);
      setDek(openedDek);
      setMeta(record.meta);
      setInitialData(data);
      setSecret("");
      statusRef.current = "ready";
      setStatus("ready");
    } catch {
      setError("Could not unlock the vault. Check the passphrase or PIN.");
    } finally {
      setBusy(false);
    }
  };

  if (status === "checking") {
    return <main className="min-h-screen grid place-items-center" role="status">Loading ZenSchedule…</main>;
  }
  if (status === "error") {
    return <main className="min-h-screen grid place-items-center p-6" role="alert">{error}</main>;
  }
  if (status === "locked") {
    return (
      <main className="min-h-screen grid place-items-center p-6">
        <form className="w-full max-w-sm space-y-4" onSubmit={unlock}>
          <h1 className="text-xl font-bold">Unlock encrypted vault</h1>
          <label className="block space-y-2">
            <span>Vault passphrase</span>
            <input
              autoComplete="current-password"
              autoFocus
              className="w-full rounded-lg border px-3 py-2"
              onChange={(event) => setSecret(event.target.value)}
              type="password"
              value={secret}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="rounded-lg px-4 py-2" disabled={busy || !secret} type="submit">
            {busy ? "Unlocking…" : "Unlock"}
          </button>
        </form>
      </main>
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
