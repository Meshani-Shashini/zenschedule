const DEVICE_ID_KEY = "zs_device_id";
const BASE36 = 36;
let lastGeneratedTimestamp = 0;

const randomBase36 = (length) =>
  Math.floor(Math.random() * BASE36 ** length).toString(BASE36).padStart(length, "0");

export const getDeviceId = (storage = globalThis.localStorage) => {
  if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function") {
    throw new Error("Local storage is unavailable for device ID creation.");
  }

  const saved = storage.getItem(DEVICE_ID_KEY);
  if (typeof saved === "string" && /^[a-z0-9]{4}$/.test(saved)) return saved;

  const deviceId = randomBase36(4);
  storage.setItem(DEVICE_ID_KEY, deviceId);
  return deviceId;
};

export const createDeviceScopedId = (prefix = "", storage = globalThis.localStorage) => {
  const now = Date.now();
  lastGeneratedTimestamp = Math.max(now, lastGeneratedTimestamp + 1);
  return `${prefix}${lastGeneratedTimestamp.toString(BASE36)}${getDeviceId(storage)}${randomBase36(2)}`;
};
