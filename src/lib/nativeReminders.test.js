import { beforeEach, describe, expect, it, vi } from "vitest";

const { Capacitor, LocalNotifications } = vi.hoisted(() => ({
  Capacitor: {
    isNativePlatform: vi.fn(),
    getPlatform: vi.fn(),
  },
  LocalNotifications: {
    checkPermissions: vi.fn(),
    requestPermissions: vi.fn(),
    checkExactNotificationSetting: vi.fn(),
    requestExactNotificationSetting: vi.fn(),
    getPending: vi.fn(),
    cancel: vi.fn(),
    schedule: vi.fn(),
  },
}));

vi.mock("@capacitor/core", () => ({ Capacitor }), { virtual: true });
vi.mock("@capacitor/local-notifications", () => ({ LocalNotifications }), { virtual: true });

import { isNative, syncNativeReminders, toNativeEvents } from "./nativeReminders";
import { scheduledNotificationReminderEvents } from "./reminders";

describe("native reminders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Capacitor.isNativePlatform.mockReturnValue(true);
    Capacitor.getPlatform.mockReturnValue("ios");
    LocalNotifications.checkPermissions.mockResolvedValue({ display: "granted" });
    LocalNotifications.getPending.mockResolvedValue({ notifications: [] });
    LocalNotifications.cancel.mockResolvedValue(undefined);
    LocalNotifications.schedule.mockResolvedValue(undefined);
  });

  it("returns false without invoking native notification APIs outside a native platform", async () => {
    Capacitor.isNativePlatform.mockReturnValue(false);

    await expect(syncNativeReminders([])).resolves.toBe(false);
    expect(isNative()).toBe(false);
    expect(LocalNotifications.checkPermissions).not.toHaveBeenCalled();
  });

  it("requests notification permission and returns false when permission is denied", async () => {
    LocalNotifications.checkPermissions.mockResolvedValue({ display: "prompt" });
    LocalNotifications.requestPermissions.mockResolvedValue({ display: "denied" });

    await expect(syncNativeReminders([])).resolves.toBe(false);
    expect(LocalNotifications.requestPermissions).toHaveBeenCalledOnce();
    expect(LocalNotifications.getPending).not.toHaveBeenCalled();
  });

  it("schedules only events within the next seven days in time order", async () => {
    const now = 1_000_000;
    const events = [
      { key: "later", title: "Later", at: now + 2000 },
      { key: "past", title: "Past", at: now },
      { key: "outside", title: "Outside", at: now + 7 * 24 * 60 * 60 * 1000 + 1 },
      { key: "soon", title: "Soon", at: now + 1000 },
      { key: "boundary", title: "Boundary", at: now + 7 * 24 * 60 * 60 * 1000 },
    ];

    await expect(syncNativeReminders(events, now)).resolves.toBe(true);

    const [scheduled] = LocalNotifications.schedule.mock.calls[0];
    expect(scheduled.notifications.map(({ title }) => title)).toEqual(["Soon", "Later", "Boundary"]);
    expect(scheduled.notifications[0]).toMatchObject({
      schedule: { at: new Date(now + 1000), allowWhileIdle: true },
    });
  });

  it("does not schedule tombstoned notification records", async () => {
    const date = "2026-12-14";
    const when = new Date(date + "T00:00:00");
    when.setMinutes(600);
    const events = scheduledNotificationReminderEvents([
      { id: "active", title: "Active", date, t: 600 },
      { id: "deleted", title: "Deleted", date, t: 660, deleted: true },
    ], when.getTime() - 1, when.getTime() + 1);

    await syncNativeReminders(toNativeEvents(events), when.getTime() - 1);

    expect(LocalNotifications.schedule.mock.calls[0][0].notifications).toHaveLength(1);
  });

  it("schedules no more than 60 upcoming events", async () => {
    const now = 1000;
    const events = Array.from({ length: 61 }, (_, index) => ({
      key: `event-${index}`,
      title: `Event ${index}`,
      at: now + index + 1,
    }));

    await syncNativeReminders(events, now);

    expect(LocalNotifications.schedule.mock.calls[0][0].notifications).toHaveLength(60);
    expect(LocalNotifications.schedule.mock.calls[0][0].notifications[0].title).toBe("Event 0");
    expect(LocalNotifications.schedule.mock.calls[0][0].notifications[59].title).toBe("Event 59");
  });

  it("uses stable positive 31-bit ids and requests Android exact alarm access when needed", async () => {
    const now = 100;
    Capacitor.getPlatform.mockReturnValue("android");
    LocalNotifications.checkExactNotificationSetting.mockResolvedValue({ exact_alarm: "denied" });
    const event = { key: "stable-key", title: "Reminder", at: now + 1 };

    await syncNativeReminders([event], now);
    const firstId = LocalNotifications.schedule.mock.calls[0][0].notifications[0].id;

    expect(firstId).toBeGreaterThan(0);
    expect(firstId).toBeLessThanOrEqual(0x7fffffff);
    expect(LocalNotifications.requestExactNotificationSetting).toHaveBeenCalledOnce();

    await syncNativeReminders([event], now);
    expect(LocalNotifications.schedule.mock.calls[1][0].notifications[0].id).toBe(firstId);
  });

  it("cancels old pending notifications before scheduling replacements", async () => {
    const calls = [];
    LocalNotifications.getPending.mockResolvedValue({
      notifications: [{ id: 21 }, { id: 22 }],
    });
    LocalNotifications.cancel.mockImplementation(async (payload) => {
      calls.push(["cancel", payload]);
    });
    LocalNotifications.schedule.mockImplementation(async (payload) => {
      calls.push(["schedule", payload]);
    });

    await syncNativeReminders([{ key: "replacement", title: "Replacement", at: 200 }], 100);

    expect(calls.map(([name]) => name)).toEqual(["cancel", "schedule"]);
    expect(calls[0][1]).toEqual({ notifications: [{ id: 21 }, { id: 22 }] });
  });

  it("adapts the existing reminder event shape without changing reminder logic", () => {
    expect(toNativeEvents([
      { key: "task-1", kind: "task", when: 123, body: "Submit report" },
    ], true, false)).toEqual([
      { key: "task-1", title: "ZenSchedule · task", at: 123, body: "Submit report" },
    ]);
    expect(toNativeEvents([
      { key: "med-1", kind: "Medication", when: 456, body: "Take medicine" },
    ])).toEqual([
      { key: "med-1", title: "ZenSchedule", at: 456, body: "You have a reminder" },
    ]);
    expect(toNativeEvents([
      { key: "med-1", kind: "Medication", when: 456, body: "Take medicine" },
    ], false)).toEqual([
      { key: "med-1", title: "ZenSchedule · Medication", at: 456, body: "Take medicine" },
    ]);
  });
});
