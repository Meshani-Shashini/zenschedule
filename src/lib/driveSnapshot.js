import { gzipSync, gunzipSync } from "fflate";
import { b64, unb64 } from "./security";

const MAGIC = new TextEncoder().encode("ZSVLT001");
const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const HEADER_LENGTH = MAGIC.length + SALT_LENGTH + IV_LENGTH;
const PBKDF2_ITERATIONS = 600000;

const concatBytes = (...parts) => {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const result = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
};

const deriveRawKey = async (recoverySecret, salt) => {
  if (typeof recoverySecret !== "string" || recoverySecret.length < 8) {
    throw new TypeError("Enter a recovery secret with at least 8 characters.");
  }
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(recoverySecret),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return new Uint8Array(await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    material,
    256,
  ));
};

const assertRawKey = (rawKey) => {
  if (!(rawKey instanceof Uint8Array) || rawKey.length !== 32) {
    throw new TypeError("A 256-bit snapshot key is required.");
  }
};

export const createSnapshotSalt = () => crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
export const snapshotSaltToString = (salt) => b64(salt);
export const snapshotSaltFromString = (value) => {
  const salt = unb64(value);
  if (salt.length !== SALT_LENGTH) throw new TypeError("Invalid snapshot encryption salt.");
  return salt;
};
export const deriveSnapshotKey = deriveRawKey;

export const snapshotKeyCheck = async (rawKey) => {
  assertRawKey(rawKey);
  const key = await crypto.subtle.importKey(
    "raw",
    rawKey,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const proof = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode("ZenSchedule Drive snapshot key check v1"),
  );
  return b64(proof);
};

export const getSnapshotSalt = (encryptedBytes) => {
  if (!(encryptedBytes instanceof Uint8Array) || encryptedBytes.length < HEADER_LENGTH + 16) {
    throw new TypeError("The Drive snapshot is invalid or incomplete.");
  }
  for (let index = 0; index < MAGIC.length; index += 1) {
    if (encryptedBytes[index] !== MAGIC[index]) throw new TypeError("Unsupported Drive snapshot format.");
  }
  return encryptedBytes.slice(MAGIC.length, MAGIC.length + SALT_LENGTH);
};

export const encryptSnapshot = async (snapshot, rawKey, salt) => {
  assertRawKey(rawKey);
  if (!(salt instanceof Uint8Array) || salt.length !== SALT_LENGTH) {
    throw new TypeError("A 128-bit snapshot salt is required.");
  }
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const key = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["encrypt"]);
  const compressed = gzipSync(new TextEncoder().encode(JSON.stringify(snapshot)));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, compressed));
  return concatBytes(MAGIC, salt, iv, ciphertext);
};

export const decryptSnapshot = async (encryptedBytes, rawKey) => {
  assertRawKey(rawKey);
  const salt = getSnapshotSalt(encryptedBytes);
  const ivStart = MAGIC.length + SALT_LENGTH;
  const iv = encryptedBytes.slice(ivStart, ivStart + IV_LENGTH);
  const ciphertext = encryptedBytes.slice(HEADER_LENGTH);
  const key = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["decrypt"]);
  const compressed = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
  const snapshot = JSON.parse(new TextDecoder().decode(gunzipSync(new Uint8Array(compressed))));
  return { salt, snapshot };
};
