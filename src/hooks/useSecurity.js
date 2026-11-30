import { useEffect, useRef, useState } from "react";
import { hashPin } from "../lib/security";

const SEC_KEY = "zs_sec";
const loadSec = () => { try { return JSON.parse(localStorage.getItem(SEC_KEY)); } catch (e) { return null; } };
const saveSec = (value) => { try { if (value) localStorage.setItem(SEC_KEY, JSON.stringify(value)); else localStorage.removeItem(SEC_KEY); } catch (e) {} };
const readStoredValue = (key, fallback) => { try { return localStorage.getItem(key) || fallback; } catch (e) { return fallback; } };
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (str) => Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
const b64u = (buf) => b64(buf).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const credObj = (credential) => (typeof credential === "string" ? { id: credential, pk: "", alg: -7 } : credential);
const derToRaw = (der) => {
  const bytes = new Uint8Array(der);
  let offset = 2;
  if (bytes[1] & 0x80) offset += bytes[1] & 0x7f;
  const rLength = bytes[offset + 1], r = bytes.slice(offset + 2, offset + 2 + rLength);
  offset += 2 + rLength;
  const sLength = bytes[offset + 1], s = bytes.slice(offset + 2, offset + 2 + sLength);
  const fix = (value) => {
    while (value.length > 32 && value[0] === 0) value = value.slice(1);
    const result = new Uint8Array(32);
    result.set(value, 32 - value.length);
    return result;
  };
  const result = new Uint8Array(64);
  result.set(fix(r), 0);
  result.set(fix(s), 32);
  return result;
};
const bioCheck = async () => {
  try { return !!(window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())); }
  catch (e) { return false; }
};
const bioEnroll = async () => {
  const credential = await navigator.credentials.create({ publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)),
    rp: { name: "ZenSchedule", id: location.hostname },
    user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "zenschedule-user", displayName: "ZenSchedule" },
    pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
    attestation: "none",
    timeout: 60000,
  } });
  const response = credential.response, publicKey = response.getPublicKey ? response.getPublicKey() : null;
  return { id: b64(credential.rawId), pk: publicKey ? b64(publicKey) : "", alg: response.getPublicKeyAlgorithm ? response.getPublicKeyAlgorithm() : -7 };
};
const bioAuth = async (credential) => {
  const stored = credObj(credential), challenge = crypto.getRandomValues(new Uint8Array(32));
  const assertion = await navigator.credentials.get({ publicKey: {
    challenge,
    rpId: location.hostname,
    allowCredentials: [{ type: "public-key", id: unb64(stored.id), transports: ["internal", "hybrid"] }],
    userVerification: "required",
    timeout: 60000,
  } });
  if (!stored.pk) return true;
  const response = assertion.response;
  const authenticatorData = new Uint8Array(response.authenticatorData);
  const clientData = JSON.parse(new TextDecoder().decode(response.clientDataJSON));
  const verificationError = () => Object.assign(new Error("verify"), { name: "VerifyError" });
  if (clientData.type !== "webauthn.get" || clientData.challenge !== b64u(challenge) || !(authenticatorData[32] & 4)) throw verificationError();
  const clientHash = new Uint8Array(await crypto.subtle.digest("SHA-256", response.clientDataJSON));
  const signedData = new Uint8Array(authenticatorData.length + 32);
  signedData.set(authenticatorData);
  signedData.set(clientHash, authenticatorData.length);
  const publicKey = unb64(stored.pk);
  const verified = stored.alg === -7
    ? await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      await crypto.subtle.importKey("spki", publicKey, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]),
      derToRaw(response.signature),
      signedData,
    )
    : await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      await crypto.subtle.importKey("spki", publicKey, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]),
      response.signature,
      signedData,
    );
  if (!verified) throw verificationError();
  return true;
};
const bioErrMsg = (error) => ({
  NotAllowedError: "Biometric check was cancelled or denied.",
  NotSupportedError: "Biometrics aren't supported here.",
  SecurityError: "Biometrics need a secure (https) connection.",
  InvalidStateError: "A biometric credential already exists. Please try again.",
  VerifyError: "Biometric verification failed.",
}[error && error.name] || "Biometric check failed.");

export const useSecurity = ({ savedPin, tab, flash }) => {
  const [padVal, setPadVal] = useState("");
  const [padErr, setPadErr] = useState("");
  const [padShake, setPadShake] = useState(0);
  const [padBusy, setPadBusy] = useState(false);
  const [fails, setFails] = useState(() => {
    try {
      const value = JSON.parse(localStorage.getItem("zs_lock") || "{}");
      return Number.isInteger(value.fails) && value.fails >= 0 ? value.fails : 0;
    } catch (e) { return 0; }
  });
  const [lockUntil, setLockUntil] = useState(() => {
    try {
      const value = JSON.parse(localStorage.getItem("zs_lock") || "{}");
      return Number.isFinite(value.lockUntil) ? value.lockUntil : 0;
    } catch (e) { return 0; }
  });
  const [, setLockTick] = useState(0);
  const [bioAvail, setBioAvail] = useState(false);
  const [setup, setSetup] = useState(null);
  const bioAuto = useRef(false);
  const [settingsUnlocked, setSettingsUnlocked] = useState(false);
  const [reportsUnlocked, setReportsUnlocked] = useState(false);
  const [repLock, setRepLock] = useState(() => readStoredValue("zs_replock", "0") === "1");
  const [setLock, setSetLock] = useState(() => readStoredValue("zs_setlock", "1") === "1");
  const [sec, setSec] = useState(() => loadSec());
  const [locked, setLocked] = useState(() => {
    const value = loadSec();
    return !!(value && value.hash) || !!(savedPin && savedPin !== "set");
  });
  const legacyPin = savedPin && savedPin !== "set" ? String(savedPin) : "";
  const pin = (sec && sec.hash) || legacyPin ? "set" : "";
  const secLen = (sec && sec.len) || legacyPin.length || 4;
  const bioOn = !!(sec && sec.mode === "bio" && sec.cred);

  useEffect(() => { bioCheck().then(setBioAvail); }, []);
  useEffect(() => { setPadVal(""); setPadErr(""); }, [tab, locked]);
  useEffect(() => {
    if (lockUntil <= Date.now()) return;
    const interval = setInterval(() => {
      setLockTick((value) => value + 1);
      if (Date.now() >= lockUntil) clearInterval(interval);
    }, 1000);
    return () => clearInterval(interval);
  }, [lockUntil]);

  const lockRemain = Math.max(0, Math.ceil((lockUntil - Date.now()) / 1000));
  const resetPad = () => { setPadVal(""); setPadErr(""); };
  const failPad = (message) => {
    setPadVal("");
    setPadErr(message || "Incorrect PIN. Try again.");
    setPadShake((value) => value + 1);
    if (!message) setFails((value) => {
      const next = value + 1;
      let until = lockUntil;
      if (next >= 5) { until = Date.now() + 30000; setLockUntil(until); }
      try { localStorage.setItem("zs_lock", JSON.stringify({ fails: next >= 5 ? 0 : next, lockUntil: until })); } catch (e) {}
      return next >= 5 ? 0 : next;
    });
  };
  const verifyPin = async (code) => {
    if (sec && sec.hash) {
      try { return (await hashPin(code, sec.salt)) === sec.hash; }
      catch (e) { return false; }
    }
    return !!legacyPin && legacyPin === code;
  };
  const setupPin = async (code, length) => {
    if (!(window.crypto && crypto.subtle)) { flash("Secure PIN storage needs an https connection."); return false; }
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await hashPin(code, salt);
    const value = { ...(sec || {}), mode: sec && sec.mode ? sec.mode : "pin", len: length, salt, hash };
    saveSec(value);
    setSec(value);
    return true;
  };
  const loginDone = async (code) => {
    if (await verifyPin(code)) {
      if (!(sec && sec.hash)) await setupPin(code, code.length);
      setLocked(false);
      resetPad();
      setFails(0);
      setLockUntil(0);
      try { localStorage.setItem("zs_lock", JSON.stringify({ fails: 0, lockUntil: 0 })); } catch (e) {}
    } else failPad();
  };
  const bioRun = async (onSuccess) => {
    try { await bioAuth(sec.cred); resetPad(); onSuccess(); }
    catch (error) { setPadErr(bioErrMsg(error) + " Use your PIN instead."); }
  };
  useEffect(() => {
    if (locked && bioOn && !bioAuto.current) {
      bioAuto.current = true;
      bioRun(() => setLocked(false));
    }
  }, [locked, bioOn]);
  const padPress = (digit, length, onDone) => {
    if (lockRemain > 0 || padBusy) return;
    const value = (padVal + digit).slice(0, length);
    setPadVal(value);
    setPadErr("");
    if (value.length === length) {
      setPadBusy(true);
      setTimeout(async () => {
        try { await onDone(value); }
        finally { setPadBusy(false); }
      }, 120);
    }
  };
  const setupDone = async (code) => {
    if (setup.stage === "enter") {
      setSetup({ ...setup, stage: "confirm", first: code });
      resetPad();
    } else if (code !== setup.first) {
      failPad("PINs didn't match. Start again.");
      setSetup({ ...setup, stage: "enter", first: "" });
    } else if (await setupPin(code, setup.len)) {
      setSetup(null);
      resetPad();
      flash("PIN saved securely");
    }
  };
  const chooseMode = async (mode) => {
    if (!pin) { flash("Set a PIN first. It is your backup sign-in."); return; }
    if (mode === "pin") {
      const value = { ...sec, mode: "pin" };
      saveSec(value);
      setSec(value);
      flash("PIN sign-in selected");
      return;
    }
    if (!bioAvail) { flash("Biometrics aren't available on this device."); return; }
    try {
      const credential = await bioEnroll(), value = { ...sec, mode: "bio", cred: credential };
      saveSec(value);
      setSec(value);
      flash("Biometric sign-in enabled. Your PIN stays as backup.");
    } catch (error) { flash(bioErrMsg(error)); }
  };
  const removePin = () => {
    if (confirm("Remove your PIN and biometric sign-in?")) {
      saveSec(null);
      setSec(null);
      setLocked(false);
      flash("PIN removed");
    }
  };

  return {
    bioAvail, bioOn, bioRun, chooseMode, failPad, lockRemain, locked, loginDone, padBusy, padErr,
    padPress, padShake, padVal, pin, removePin, repLock, reportsUnlocked, resetPad, secLen, setLock,
    setLocked, setPadVal, setRepLock, setReportsUnlocked, setSettingsUnlocked, setSetLock, setSetup,
    setup, setupDone, settingsUnlocked, verifyPin,
  };
};
