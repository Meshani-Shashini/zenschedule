import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { LS_KEY } from "../lib/storage";
import { isSealed, openVault, sealJson, unsealJson } from "../lib/vault";

const VaultContext = createContext(null);

export const isVaultRecord = (value) =>
  isSealed(value) &&
  !!value.meta &&
  typeof value.meta === "object" &&
  value.meta.v === 1 &&
  typeof value.meta.salt === "string" &&
  typeof value.meta.iv === "string" &&
  typeof value.meta.wrapped === "string";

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
  const writeQueue = useRef(Promise.resolve());

  useEffect(() => {
    let active = true;
    let raw;
    try {
      raw = localStorage.getItem(LS_KEY);
    } catch (loadError) {
      console.error("Could not read saved data:", loadError);
      if (active) {
        setInitialData(null);
        setStatus("ready");
      }
      return () => { active = false; };
    }

    let stored;
    try {
      stored = raw == null ? null : JSON.parse(raw);
    } catch (loadError) {
      console.error("Could not parse saved data:", loadError);
      if (active) {
        setInitialData(null);
        setStatus("ready");
      }
      return () => { active = false; };
    }

    if (isSealed(stored)) {
      if (!isVaultRecord(stored)) {
        const loadError = new Error("Encrypted application data has invalid vault metadata.");
        if (active) {
          setError(loadError.message);
          setStatus("error");
        }
      } else if (active) {
        setRecord(stored);
        setStatus("locked");
      }
    } else if (active) {
      setInitialData(stored || null);
      setStatus("ready");
    }
    return () => { active = false; };
  }, []);

  const readValue = useCallback(
    (key, fallback) => readVaultValue(key, fallback, { active: !!dek, dek, meta }),
    [dek, meta],
  );
  const writeValue = useCallback((key, value) => {
    const session = { active: !!dek, dek, meta };
    const operation = writeQueue.current.then(() => writeVaultValue(key, value, session));
    writeQueue.current = operation.catch(() => {});
    return operation;
  }, [dek, meta]);
  const context = useMemo(() => ({
    active: !!dek,
    dek,
    initialData,
    meta,
    readValue,
    writeValue,
  }), [dek, initialData, meta, readValue, writeValue]);

  const unlock = async (event) => {
    event.preventDefault();
    if (!secret || busy) return;
    setBusy(true);
    setError("");
    try {
      const openedDek = await openVault(secret, record.meta);
      const data = await unsealJson(openedDek, record);
      if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new Error("Vault data has an invalid format.");
      }
      setDek(openedDek);
      setMeta(record.meta);
      setInitialData(data);
      setSecret("");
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
            <span>Vault passphrase or PIN</span>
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

  return <VaultContext.Provider value={context}>{children}</VaultContext.Provider>;
};
