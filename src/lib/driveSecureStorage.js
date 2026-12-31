import { Capacitor } from "@capacitor/core";
import { SecureStoragePlugin } from "capacitor-secure-storage-plugin";
import { b64, unb64 } from "./security";

const PREFIX = "zenschedule-drive-vault:";
const REFRESH_TOKEN_KEY = "google-refresh-token";
const ACTIVE_SALT_KEY = "active-snapshot-salt";
let initialized = false;
let initializing;

const ensureNativeStorage = async () => {
  if (Capacitor.getPlatform() === "web") {
    throw new Error("Secure Drive backup setup is available in the ZenSchedule mobile app.");
  }
  if (initialized) return;
  if (!initializing) {
    initializing = (async () => {
      initialized = true;
    })().catch((error) => {
      initializing = undefined;
      throw error;
    });
  }
  await initializing;
};

const fullKey = (key) => PREFIX + key;
const getStoredValue = async (key) => {
  await ensureNativeStorage();
  const storageKey = fullKey(key);
  const { value: keys } = await SecureStoragePlugin.keys();
  if (!keys.includes(storageKey)) return null;
  return (await SecureStoragePlugin.get({ key: storageKey })).value;
};
const setStoredValue = async (key, value) => {
  await ensureNativeStorage();
  await SecureStoragePlugin.set({ key: fullKey(key), value });
};
const removeStoredValue = async (key) => {
  await ensureNativeStorage();
  const storageKey = fullKey(key);
  const { value: keys } = await SecureStoragePlugin.keys();
  if (keys.includes(storageKey)) await SecureStoragePlugin.remove({ key: storageKey });
};

export const getSecureRefreshToken = async () => {
  return getStoredValue(REFRESH_TOKEN_KEY);
};

export const setSecureRefreshToken = async (token) => {
  if (typeof token !== "string" || !token) throw new TypeError("A Google refresh token is required.");
  return setStoredValue(REFRESH_TOKEN_KEY, token);
};

export const clearSecureDriveCredentials = async () => {
  await removeStoredValue(REFRESH_TOKEN_KEY);
};

export const getActiveSnapshotSalt = async () => {
  const encoded = await getStoredValue(ACTIVE_SALT_KEY);
  if (!encoded) return null;
  const salt = unb64(encoded);
  if (salt.length !== 16) throw new Error("Stored Drive snapshot key metadata is invalid.");
  return salt;
};

export const setActiveSnapshotSalt = async (salt) => {
  if (!(salt instanceof Uint8Array) || salt.length !== 16) {
    throw new TypeError("A 128-bit snapshot salt is required.");
  }
  await setStoredValue(ACTIVE_SALT_KEY, b64(salt));
};

export const getSecureSnapshotKey = async (salt) => {
  const key = await getStoredValue("snapshot-key-" + b64(salt));
  return key ? unb64(key) : null;
};

export const setSecureSnapshotKey = async (salt, rawKey) => {
  if (!(salt instanceof Uint8Array) || salt.length !== 16 ||
      !(rawKey instanceof Uint8Array) || rawKey.length !== 32) {
    throw new TypeError("Invalid Drive snapshot key material.");
  }
  await setStoredValue("snapshot-key-" + b64(salt), b64(rawKey));
  await setActiveSnapshotSalt(salt);
};
