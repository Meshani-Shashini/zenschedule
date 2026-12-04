import { b64, unb64 } from "./security";

const ITERATIONS = 600000;
const ENVELOPE_VERSION = 1;
const ENCRYPTION = "AES-GCM-256";
const KDF = "PBKDF2-SHA256";

const makeError = (message, code) => {
  const error = new Error(message);
  error.code = code;
  return error;
};

const deriveKey = async (passphrase, salt) => {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
};

export const encryptBackup = async (plainObject, passphrase) => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const plaintext = new TextEncoder().encode(JSON.stringify(plainObject));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);

  return {
    v: ENVELOPE_VERSION,
    enc: ENCRYPTION,
    kdf: KDF,
    iter: ITERATIONS,
    salt: b64(salt),
    iv: b64(iv),
    updatedAt: plainObject?.updatedAt ?? Date.now(),
    data: b64(ciphertext),
  };
};

export const decryptBackup = async (envelope, passphrase) => {
  if (!envelope || typeof envelope !== "object" || Array.isArray(envelope)
    || envelope.v !== ENVELOPE_VERSION
    || envelope.enc !== ENCRYPTION
    || envelope.kdf !== KDF
    || envelope.iter !== ITERATIONS
    || typeof envelope.salt !== "string"
    || typeof envelope.iv !== "string"
    || typeof envelope.data !== "string") {
    throw makeError("Unsupported or invalid encrypted backup format", "BAD_FORMAT");
  }

  let salt;
  let iv;
  let ciphertext;
  try {
    salt = unb64(envelope.salt);
    iv = unb64(envelope.iv);
    ciphertext = unb64(envelope.data);
  } catch {
    throw makeError("Unsupported or invalid encrypted backup format", "BAD_FORMAT");
  }
  if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 16) {
    throw makeError("Unsupported or invalid encrypted backup format", "BAD_FORMAT");
  }

  const key = await deriveKey(passphrase, salt);
  let plaintext;
  try {
    plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
  } catch {
    throw makeError("Unable to decrypt backup", "BAD_PASSPHRASE");
  }

  try {
    return JSON.parse(new TextDecoder().decode(plaintext));
  } catch {
    throw makeError("Invalid encrypted backup data", "BAD_FORMAT");
  }
};

export const isEncryptedBackup = (obj) =>
  !!obj && typeof obj === "object" && obj.v === ENVELOPE_VERSION && !!obj.enc;
