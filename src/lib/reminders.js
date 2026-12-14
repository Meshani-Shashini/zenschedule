import { reminderNotificationContent } from "./reminderContent";

const TRIGGER_TAG = "zs-trigger:";

export const missedRemindersBetween = (events, after, through, seenKeys = new Set()) =>
  events
    .filter((event) => event.when > after && event.when <= through && !seenKeys.has(event.key))
    .sort((a, b) => a.when - b.when);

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
    }, hideDetailsOnLockScreen);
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
    }, hideDetailsOnLockScreen);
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
