import { reminderNotificationContent } from "./reminderContent";
import { isoOf } from "./dates";

const TRIGGER_TAG = "zs-trigger:";

export const missedRemindersBetween = (events, after, through, seenKeys = new Set()) =>
  events
    .filter((event) => event.when > after && event.when <= through && !seenKeys.has(event.key))
    .sort((a, b) => a.when - b.when);

export const scheduledTaskReminderCandidates = (tasks, done = {}, skipped = {}, off = {}, remDef = {}) =>
  tasks
    .filter((task) => task && task.deleted !== true && task.t != null && task.date &&
      !done[task.id] && !skipped[task.id] && !off[task.cat])
    .map((task) => ({
      task,
      lead: task.rem != null
        ? task.rem
        : remDef[task.cat === "Fitness" ? "Health" : task.cat] ?? 30,
    }));

export const scheduledMedicationReminderCandidates = (doses, freq = {}, taken = {}, weekday, date) =>
  doses.filter((medication) => medication && medication.deleted !== true &&
    (freq[medication.id] || medication.days)[weekday] && !taken[medication.id + "|" + date]);

export const scheduledNotificationCandidates = (notifications) =>
  notifications.filter((notification) => notification && notification.deleted !== true);

export const scheduledNotificationReminderEvents = (notifications, after, through) =>
  scheduledNotificationCandidates(notifications).flatMap((notification) => {
    const whenDate = new Date(notification.date + "T00:00:00");
    whenDate.setMinutes(notification.t);
    const when = whenDate.getTime();
    if (!(when > after && when <= through)) return [];
    return [{
      key: notification.id + notification.date,
      title: notification.title,
      kind: "Notification",
      body: "",
      when,
      date: isoOf(whenDate),
      minutes: whenDate.getHours() * 60 + whenDate.getMinutes(),
    }];
  });

export const supportsNotificationTriggers = (scope, registration) =>
  typeof scope?.TimestampTrigger === "function" &&
  typeof registration?.showNotification === "function" &&
  typeof registration?.getNotifications === "function";

export const showReminderNotification = async (registration, title, options, NotificationConstructor) => {
  if (typeof registration?.showNotification === "function") {
    return registration.showNotification(title, options);
  }
  if (typeof NotificationConstructor !== "function") {
    throw new Error("Browser notifications are unavailable.");
  }
  return new NotificationConstructor(title, options);
};

export const syncNotificationTriggers = async (
  registration,
  events,
  TimestampTrigger,
  now = Date.now(),
  hideDetailsOnLockScreen = true,
  hideTaskNotesOnLockScreen = true,
) => {
  if (!supportsNotificationTriggers({ TimestampTrigger }, registration)) {
    return { supported: false, scheduled: 0 };
  }

  const upcoming = events.filter((event) => event.when > now);
  const desired = new Map(upcoming.map((event) => [event.key, event]));
  const existing = (await registration.getNotifications()).filter((notification) =>
    notification.tag?.startsWith(TRIGGER_TAG));
  const retained = new Set();

  for (const notification of existing) {
    const key = notification.tag.slice(TRIGGER_TAG.length);
    const event = desired.get(key);
    const content = event && reminderNotificationContent({
      kind: event.kind,
      title: `ZenSchedule · ${event.kind}`,
      body: event.body,
    }, hideDetailsOnLockScreen, hideTaskNotesOnLockScreen);
    if (
      event &&
      notification.data?.when === event.when &&
      notification.title === content.title &&
      notification.body === content.body
    ) retained.add(key);
    else if (!notification.data?.when || notification.data.when > now) notification.close();
  }

  for (const event of upcoming) {
    if (retained.has(event.key)) continue;
    const content = reminderNotificationContent({
      kind: event.kind,
      title: `ZenSchedule · ${event.kind}`,
      body: event.body,
    }, hideDetailsOnLockScreen, hideTaskNotesOnLockScreen);
    await registration.showNotification(content.title, {
      body: content.body,
      icon: "icon-192.png",
      tag: `${TRIGGER_TAG}${event.key}`,
      data: { when: event.when },
      showTrigger: new TimestampTrigger(event.when),
    });
  }

  return { supported: true, scheduled: upcoming.length };
};
