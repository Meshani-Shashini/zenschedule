import { Capacitor } from "@capacitor/core";
import { SecureStoragePlugin } from "capacitor-secure-storage-plugin";

const PREFIX = "zenschedule-drive-vault:";
const REFRESH_TOKEN_KEY = "google-refresh-token";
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
