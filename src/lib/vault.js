import { b64, unb64 } from "./security";

const VERSION = 1;
const ITERATIONS = 600000;
const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const AES_GCM = { name: "AES-GCM", length: 256 };
const GCM = { name: "AES-GCM" };

const assertSecret = (secret) => {
  if (typeof secret !== "string") throw new TypeError("Vault secret must be a string.");
};

const deriveWrappingKey = async (secret, salt) => {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" },
    material,
    AES_GCM,
    false,
    ["wrapKey", "unwrapKey"],
  );
};

const decodeEnvelope = (meta) => {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)
    || meta.v !== VERSION
    || typeof meta.salt !== "string"
    || typeof meta.iv !== "string"
    || typeof meta.wrapped !== "string") {
    throw new Error("Invalid vault metadata.");
  }

  const salt = unb64(meta.salt);
  const iv = unb64(meta.iv);
  const wrapped = unb64(meta.wrapped);
  if (salt.length !== SALT_LENGTH || iv.length !== IV_LENGTH || wrapped.length !== 32 + TAG_LENGTH) {
    throw new Error("Invalid vault metadata.");
  }
  return { salt, iv, wrapped };
};

const makeMeta = async (secret, extractableDek) => {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const wrappingKey = await deriveWrappingKey(secret, salt);
  const wrapped = await crypto.subtle.wrapKey("raw", extractableDek, wrappingKey, { ...GCM, iv });
  return {
    v: VERSION,
    salt: b64(salt),
    iv: b64(iv),
    wrapped: b64(wrapped),
  };
};

const unwrapDek = async (secret, meta, extractable) => {
  assertSecret(secret);
  const { salt, iv, wrapped } = decodeEnvelope(meta);
  const wrappingKey = await deriveWrappingKey(secret, salt);
  return crypto.subtle.unwrapKey(
    "raw",
    wrapped,
    wrappingKey,
    { ...GCM, iv },
    AES_GCM,
    extractable,
    ["encrypt", "decrypt"],
  );
};

export const createVault = async (secret) => {
  assertSecret(secret);
  const wrappingDek = await crypto.subtle.generateKey(AES_GCM, true, ["encrypt", "decrypt"]);
  const meta = await makeMeta(secret, wrappingDek);
  const rawDek = await crypto.subtle.exportKey("raw", wrappingDek);
  const dek = await crypto.subtle.importKey("raw", rawDek, AES_GCM, false, ["encrypt", "decrypt"]);
  new Uint8Array(rawDek).fill(0);
  return { dek, meta };
};

export const openVault = (secret, meta) => unwrapDek(secret, meta, false);

export const changeSecret = async (oldSecret, newSecret, meta) => {
  assertSecret(newSecret);
  const wrappingDek = await unwrapDek(oldSecret, meta, true);
  return makeMeta(newSecret, wrappingDek);
};

const encryptBytes = async (dek, bytes) => {
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const ct = await crypto.subtle.encrypt({ ...GCM, iv }, dek, bytes);
  return { v: VERSION, iv: b64(iv), ct: b64(ct) };
};

const decodeBox = (box) => {
  if (!isSealed(box)) throw new Error("Invalid sealed data.");
  const iv = unb64(box.iv);
  const ct = unb64(box.ct);
  if (iv.length !== IV_LENGTH || ct.length < TAG_LENGTH) throw new Error("Invalid sealed data.");
  return { iv, ct };
};

export const sealJson = (dek, obj) => {
  const encoded = JSON.stringify(obj);
  if (encoded === undefined) throw new TypeError("Value cannot be serialized as JSON.");
  return encryptBytes(dek, new TextEncoder().encode(encoded));
};

export const unsealJson = async (dek, box) => {
  const { iv, ct } = decodeBox(box);
  const plaintext = await crypto.subtle.decrypt({ ...GCM, iv }, dek, ct);
  return JSON.parse(new TextDecoder().decode(plaintext));
};

export const sealBytes = (dek, uint8array) => {
  if (!(uint8array instanceof Uint8Array)) throw new TypeError("Image data must be a Uint8Array.");
  return encryptBytes(dek, uint8array);
};

export const unsealBytes = async (dek, box) => {
  const { iv, ct } = decodeBox(box);
  return new Uint8Array(await crypto.subtle.decrypt({ ...GCM, iv }, dek, ct));
};

export const isSealed = (obj) =>
  !!obj &&
  typeof obj === "object" &&
  !Array.isArray(obj) &&
  obj.v === VERSION &&
  typeof obj.iv === "string" &&
  typeof obj.ct === "string";
