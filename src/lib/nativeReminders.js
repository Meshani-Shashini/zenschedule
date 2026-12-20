import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { reminderNotificationContent } from "./reminderContent";

const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
const MAX_NOTIFICATIONS = 60;

const notificationId = (key) => {
  let hash = 0x811c9dc5;
  for (let index = 0; index < key.length; index += 1) {
    hash = Math.imul(hash ^ key.charCodeAt(index), 0x01000193);
  }
  return (hash & 0x7fffffff) || 1;
};

export const isNative = () => Capacitor.isNativePlatform();

export const getNativeNotificationPermission = async () => {
  if (!isNative()) return "unsupported";
  const permission = await LocalNotifications.checkPermissions();
  return permission.display || "prompt";
};

export const openNativeNotificationSettings = async () => {
  if (!isNative()) return "unsupported";
  const permission = await LocalNotifications.requestPermissions();
  return permission.display || "prompt";
};

export const toNativeEvents = (
  events,
  hideDetailsOnLockScreen = true,
  hideTaskNotesOnLockScreen = true,
) =>
  events.map((event) => ({
    key: event.key,
    ...reminderNotificationContent({
      kind: event.kind,
      title: `ZenSchedule · ${event.kind}`,
      body: event.body,
    }, hideDetailsOnLockScreen, hideTaskNotesOnLockScreen),
    at: event.when,
  }));

export const syncNativeReminders = async (events, now = Date.now()) => {
  if (!isNative()) return false;

  let permission = await LocalNotifications.checkPermissions();
  if (permission.display !== "granted") {
    permission = await LocalNotifications.requestPermissions();
  }
  if (permission.display !== "granted") return false;

  if (Capacitor.getPlatform() === "android") {
    try {
      const exactSetting = await LocalNotifications.checkExactNotificationSetting();
      if (exactSetting.exact_alarm !== "granted") {
        await LocalNotifications.requestExactNotificationSetting();
      }
    } catch (error) {
      console.warn("Could not check or request exact alarm access:", error);
    }
  }

  const pending = await LocalNotifications.getPending();
  await LocalNotifications.cancel({ notifications: pending.notifications });

  const notifications = events
    .filter((event) => Number.isFinite(event.at) && event.at > now && event.at <= now + SEVEN_DAYS)
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX_NOTIFICATIONS)
    .map((event) => ({
      id: notificationId(event.key),
      title: event.title,
      body: event.body || "",
      schedule: { at: new Date(event.at), allowWhileIdle: true },
    }));

  if (notifications.length) {
    await LocalNotifications.schedule({ notifications });
  }
  return true;
};
