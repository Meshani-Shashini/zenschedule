import { describe, expect, it, vi } from "vitest";
import { at } from "../test/helpers";
import {
  missedRemindersBetween,
  scheduledMedicationReminderCandidates,
  scheduledNotificationCandidates,
  scheduledNotificationReminderEvents,
  scheduledTaskReminderCandidates,
  showReminderNotification,
  supportsNotificationTriggers,
  syncNotificationTriggers,
} from "./reminders";

describe("missedRemindersBetween", () => {
  it("uses an exclusive after boundary and inclusive through boundary", () => {
    const after = at("2026-12-04T12:00:00");
    const through = after + 1000;
    const events = [
      { key: "after", when: after },
      { key: "after-plus-one", when: after + 1 },
      { key: "through", when: through },
      { key: "through-plus-one", when: through + 1 },
    ];

    expect(missedRemindersBetween(events, after, through).map((event) => event.key))
      .toEqual(["after-plus-one", "through"]);
  });

  it("excludes seen keys without mutating the supplied Set and supports its default Set", () => {
    const events = [
      { key: "seen", when: 10 },
      { key: "unseen", when: 20 },
    ];
    const seenKeys = new Set(["seen"]);

    expect(missedRemindersBetween(events, 0, 30).map((event) => event.key))
      .toEqual(["seen", "unseen"]);
    expect(missedRemindersBetween(events, 0, 30, seenKeys)).toEqual([events[1]]);
    expect(seenKeys).toEqual(new Set(["seen"]));
  });

  it("returns an empty list for empty events and closed windows", () => {
    expect(missedRemindersBetween([], 0, 10)).toEqual([]);
    expect(missedRemindersBetween([{ key: "event", when: 5 }], 5, 5)).toEqual([]);
    expect(missedRemindersBetween([{ key: "event", when: 5 }], 6, 5)).toEqual([]);
  });

  it("throws for non-array events", () => {
    // NOTE: possible bug — non-array input is not guarded before calling filter.
    expect(() => missedRemindersBetween(null, 0, 10)).toThrow(TypeError);
    expect(() => missedRemindersBetween({}, 0, 10)).toThrow(TypeError);
  });

  it("skips events with missing or invalid timestamps", () => {
    const events = [
      { key: "missing" },
      { key: "nan", when: Number.NaN },
      { key: "invalid-string", when: "not-a-time" },
      { key: "valid", when: 10 },
    ];

    expect(missedRemindersBetween(events, 0, 20)).toEqual([events[3]]);
  });

  it("sorts by time but preserves repeated input events", () => {
    const repeated = { key: "repeat", when: 20 };
    const events = [
      { key: "later", when: 30 },
      repeated,
      { key: "earlier", when: 10 },
      repeated,
    ];
    const result = missedRemindersBetween(events, 0, 40);

    // NOTE: possible bug — duplicate event entries are not deduplicated.
    expect(result).toEqual([
      { key: "earlier", when: 10 },
      repeated,
      { key: "repeat", when: 20 },
      { key: "later", when: 30 },
    ]);
  });

  it("supports windows longer than one day", () => {
    const after = at("2026-12-01T10:00:00");
    const events = [
      { key: "within-gap", when: at("2026-12-03T10:00:00") },
      { key: "outside-gap", when: at("2026-12-04T10:00:00") },
    ];

    expect(missedRemindersBetween(events, after, at("2026-12-03T12:00:00")))
      .toEqual([events[0]]);
  });

  it("handles a window crossing midnight", () => {
    const after = at("2026-12-04T23:50:00");
    const through = at("2026-12-05T00:10:00");
    const events = [
      { key: "before-midnight", when: at("2026-12-04T23:55:00") },
      { key: "after-midnight", when: at("2026-12-05T00:05:00") },
    ];

    expect(missedRemindersBetween(events, after, through)).toEqual(events);
  });
});

describe("scheduledTaskReminderCandidates", () => {
  it("does not produce reminders for tombstoned tasks", () => {
    const tasks = [
      { id: "active", title: "Active task", date: "2026-12-14", t: 540, cat: "Personal" },
      { id: "deleted", title: "Removed task", date: "2026-12-14", t: 600, cat: "Personal", deleted: true },
    ];

    expect(scheduledTaskReminderCandidates(tasks).map(({ task }) => task.id)).toEqual(["active"]);
  });
});

describe("scheduledMedicationReminderCandidates", () => {
  it("does not produce reminders for tombstoned medications or doses already taken", () => {
    const doses = [
      { id: "active", name: "Active", days: [1, 0, 0, 0, 0, 0, 0] },
      { id: "deleted", name: "Deleted", days: [1, 0, 0, 0, 0, 0, 0], deleted: true },
      { id: "taken", name: "Taken", days: [1, 0, 0, 0, 0, 0, 0] },
    ];

    expect(scheduledMedicationReminderCandidates(
      doses,
      {},
      { "taken|2026-12-14": 1 },
      0,
      "2026-12-14",
    ).map((medication) => medication.id)).toEqual(["active"]);
  });
});

describe("scheduledNotificationCandidates", () => {
  it("filters deleted notifications from browser and native reminder events", () => {
    const date = "2026-12-14";
    const when = new Date(date + "T00:00:00");
    when.setMinutes(600);
    const notifications = [
      { id: "active", title: "Active", date, t: 600, deleted: false },
      { id: "deleted", title: "Deleted", date, t: 660, deleted: true },
    ];

    expect(scheduledNotificationCandidates(notifications).map(({ id }) => id)).toEqual(["active"]);
    expect(scheduledNotificationReminderEvents(notifications, when.getTime() - 1, when.getTime() + 1))
      .toMatchObject([{ key: "active" + date, title: "Active", kind: "Notification", when: when.getTime() }]);
  });
});

describe("supportsNotificationTriggers", () => {
  const TimestampTrigger = class {};
  const registration = {
    showNotification: vi.fn(),
    getNotifications: vi.fn(),
  };

  it("returns true only when the trigger and registration methods are available", () => {
    expect(supportsNotificationTriggers({ TimestampTrigger }, registration)).toBe(true);
    expect(supportsNotificationTriggers({}, registration)).toBe(false);
    expect(supportsNotificationTriggers({ TimestampTrigger: {} }, registration)).toBe(false);
    expect(supportsNotificationTriggers({ TimestampTrigger }, { getNotifications: vi.fn() })).toBe(false);
    expect(supportsNotificationTriggers({ TimestampTrigger }, { showNotification: vi.fn() })).toBe(false);
    expect(supportsNotificationTriggers({ TimestampTrigger }, null)).toBe(false);
  });
});

describe("showReminderNotification", () => {
  it("prefers registration.showNotification when available", async () => {
    const registration = { showNotification: vi.fn().mockResolvedValue("shown") };
    const NotificationConstructor = vi.fn();
    const options = { body: "Reminder" };

    await expect(showReminderNotification(registration, "Title", options, NotificationConstructor))
      .resolves.toBe("shown");
    expect(registration.showNotification).toHaveBeenCalledWith("Title", options);
    expect(NotificationConstructor).not.toHaveBeenCalled();
  });

  it("falls back to the Notification constructor", async () => {
    const NotificationConstructor = vi.fn(function Notification(title, options) {
      this.title = title;
      this.options = options;
    });
    const options = { body: "Reminder" };
    const result = await showReminderNotification(null, "Title", options, NotificationConstructor);

    expect(NotificationConstructor).toHaveBeenCalledWith("Title", options);
    expect(result).toMatchObject({ title: "Title", options });
  });

  it("throws when neither notification mechanism is available", async () => {
    await expect(showReminderNotification(null, "Title", {}))
      .rejects.toThrow("Browser notifications are unavailable.");
  });
});

describe("syncNotificationTriggers", () => {
  it("schedules only active notification records", async () => {
    const date = "2026-12-14";
    const when = new Date(date + "T00:00:00");
    when.setMinutes(600);
    class FakeTimestampTrigger {
      constructor(timestamp) { this.timestamp = timestamp; }
    }
    const registration = {
      getNotifications: vi.fn().mockResolvedValue([]),
      showNotification: vi.fn().mockResolvedValue(undefined),
    };
    const events = scheduledNotificationReminderEvents([
      { id: "active", title: "Active", date, t: 600 },
      { id: "deleted", title: "Deleted", date, t: 660, deleted: true },
    ], when.getTime() - 1, when.getTime() + 1);

    await expect(syncNotificationTriggers(registration, events, FakeTimestampTrigger, when.getTime() - 1))
      .resolves.toMatchObject({ scheduled: 1 });
    expect(registration.showNotification).toHaveBeenCalledOnce();
    expect(registration.showNotification.mock.calls[0][1].tag).toBe("zs-trigger:active" + date);
  });

  it("schedules future events once and closes stale future notifications", async () => {
    const now = 100;
    class FakeTimestampTrigger {
      constructor(when) {
        this.when = when;
      }
    }
    const retained = {
      tag: "zs-trigger:keep",
      data: { when: 120 },
      title: "ZenSchedule · task",
      body: "",
      close: vi.fn(),
    };
    const stale = { tag: "zs-trigger:stale", data: { when: 130 }, close: vi.fn() };
    const missingTime = { tag: "zs-trigger:missing", close: vi.fn() };
    const expired = { tag: "zs-trigger:expired", data: { when: 90 }, close: vi.fn() };
    const unrelated = { tag: "other", data: { when: 140 }, close: vi.fn() };
    const registration = {
      getNotifications: vi.fn().mockResolvedValue([retained, stale, missingTime, expired, unrelated]),
      showNotification: vi.fn().mockResolvedValue(undefined),
    };
    const events = [
      { key: "keep", kind: "task", when: 120 },
      { key: "new", kind: "medication", when: 140, body: "Dose" },
      { key: "now", kind: "task", when: now },
      { key: "past", kind: "task", when: 90 },
    ];

    await expect(syncNotificationTriggers(registration, events, FakeTimestampTrigger, now, true, false))
      .resolves.toEqual({ supported: true, scheduled: 2 });
    expect(registration.showNotification).toHaveBeenCalledTimes(1);
    expect(registration.showNotification).toHaveBeenCalledWith("ZenSchedule", {
      body: "You have a reminder",
      icon: "icon-192.png",
      tag: "zs-trigger:new",
      data: { when: 140 },
      showTrigger: expect.objectContaining({ when: 140 }),
    });
    expect(stale.close).toHaveBeenCalledOnce();
    expect(missingTime.close).toHaveBeenCalledOnce();
    expect(retained.close).not.toHaveBeenCalled();
    expect(unrelated.close).not.toHaveBeenCalled();
    // NOTE: possible bug — an expired trigger notification is not closed because its stored time is not in the future.
    expect(expired.close).not.toHaveBeenCalled();
  });

  it("replaces a pending health trigger when lock-screen privacy changes", async () => {
    const existing = {
      tag: "zs-trigger:medicine",
      data: { when: 120 },
      title: "ZenSchedule · Reminder",
      body: "Take medicine",
      close: vi.fn(),
    };
    const registration = {
      getNotifications: vi.fn().mockResolvedValue([existing]),
      showNotification: vi.fn().mockResolvedValue(undefined),
    };

    await syncNotificationTriggers(registration, [
      { key: "medicine", kind: "Reminder", when: 120, body: "Take medicine" },
    ], class FakeTimestampTrigger {}, 100);

    expect(existing.close).toHaveBeenCalledOnce();
    expect(registration.showNotification).toHaveBeenCalledWith("ZenSchedule", expect.objectContaining({
      body: "You have a reminder",
    }));
  });

  it("does nothing when TimestampTrigger is unavailable", async () => {
    const registration = {
      getNotifications: vi.fn(),
      showNotification: vi.fn(),
    };

    await expect(syncNotificationTriggers(registration, [{ key: "future", when: 200 }], undefined, 100))
      .resolves.toEqual({ supported: false, scheduled: 0 });
    expect(registration.getNotifications).not.toHaveBeenCalled();
    expect(registration.showNotification).not.toHaveBeenCalled();
  });
});
