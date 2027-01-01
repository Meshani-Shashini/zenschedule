import { describe, expect, it } from "vitest";
import { addDays, addMon, isoDateToEpoch, parseDateS, streakOf } from "./dates";
import { parse, parseNotifArgs, nextId } from "./parse";
import { baseAmt } from "./finance";
import { byPriority } from "./priority";
import { maskDate, fmt, parseTimeS } from "./time";
import { LS_KEY, STORAGE_SCHEMA_VERSION, migrate, readJson } from "./storage";
import { CHECKS, RULES, validate } from "./validate";
import { inWH, whSpan, whStats } from "./workingHours";
import { parseVoice } from "./voice";
import { medicationDaysRemaining, medicationRefillNeeded, migrateMedications, normalizeMedication } from "./medications";
import { removeTaskTargets, taskSeriesTargets } from "./taskDelete";
import { taskStatus, taskStatusCounts } from "./taskStatus";
import { missedRemindersBetween, showReminderNotification, syncNotificationTriggers } from "./reminders";
import { afterEach, beforeEach, vi } from "vitest";

let storageValues;

beforeEach(() => {
  storageValues = new Map([["zs_device_id", "a3f0"]]);
  vi.stubGlobal("localStorage", {
    getItem: (key) => storageValues.get(key) || null,
    setItem: (key, value) => storageValues.set(key, String(value)),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("time and dates", () => {
  it("formats clock minutes and handles values across midnight", () => {
    expect(fmt(0)).toBe("00:00");
    expect(fmt(1500)).toBe("01:00");
    expect(parseTimeS("23:59")).toBe(1439);
    expect(parseTimeS("24:00")).toBeNull();
    expect(parseTimeS("")).toBeNull();
  });

  it("masks input and parses strict valid dates, including leap years", () => {
    expect(maskDate("29022024", "DMY")).toBe("29/02/2024");
    expect(maskDate("20240229", "YMD")).toBe("2024/02/29");
    expect(parseDateS("29/02/2024")).toBe("2024-02-29");
    expect(parseDateS("31/02/2026")).toBeNull();
    expect(parseDateS("", "DMY")).toBeNull();
    expect(parseDateS("2024/02/29", "YMD")).toBe("2024-02-29");
  });

  it("converts valid ISO calendar dates to positive epoch seconds", () => {
    expect(isoDateToEpoch("2027-01-04")).toBe(Math.floor(new Date("2027-01-04T00:00:00").getTime() / 1000));
    expect(isoDateToEpoch("2027-02-29")).toBeNull();
    expect(isoDateToEpoch("04/01/2027")).toBeNull();
    expect(isoDateToEpoch("")).toBeNull();
  });

  it("adds days and clamps month-end dates", () => {
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
    expect(addMon("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMon("2024-01-31", 1)).toBe("2024-02-29");
  });

  it("counts a current or most-recent consecutive habit streak", () => {
    expect(streakOf(["2026-02-09", "2026-02-10"], "2026-02-10")).toBe(2);
    expect(streakOf(["2026-02-09"], "2026-02-10")).toBe(1);
    expect(streakOf([], "2026-02-10")).toBe(0);
  });
});

describe("working hours", () => {
  const overnight = { start: 22 * 60, end: 6 * 60 };

  it("handles overnight spans and their boundary times", () => {
    expect(whSpan(overnight)).toBe(480);
    expect(inWH(22 * 60, overnight)).toBe(true);
    expect(inWH(2 * 60, overnight)).toBe(true);
    expect(inWH(6 * 60, overnight)).toBe(false);
    expect(inWH(12 * 60, overnight)).toBe(false);
  });

  it("counts scheduled minutes inside and outside working hours", () => {
    expect(whStats([{ t: 21 * 60 + 55, dur: 20 }], overnight))
      .toEqual({ used: 15, over: 5, free: 465 });
  });
});

describe("notification reminders", () => {
  it("finds unseen reminders due after the last active timestamp", () => {
    const events = [
      { key: "before", when: 99 },
      { key: "start", when: 100 },
      { key: "due", when: 150 },
      { key: "after", when: 201 },
      { key: "seen", when: 175 },
    ];
    expect(missedRemindersBetween(events, 100, 200, new Set(["seen"])).map((event) => event.key))
      .toEqual(["due"]);
  });

  it("uses service-worker notifications when available and falls back to the page API", async () => {
    const calls = [];
    const options = { body: "Test" };
    const registration = {
      showNotification: async (title, notificationOptions) => calls.push(["worker", title, notificationOptions]),
    };
    class NotificationConstructor {
      constructor(title, notificationOptions) {
        calls.push(["page", title, notificationOptions]);
      }
    }

    await showReminderNotification(registration, "Reminder", options, NotificationConstructor);
    await showReminderNotification(null, "Fallback", options, NotificationConstructor);

    expect(calls).toEqual([
      ["worker", "Reminder", options],
      ["page", "Fallback", options],
    ]);
    await expect(showReminderNotification(null, "Unavailable", options, undefined))
      .rejects.toThrow("Browser notifications are unavailable.");
  });

  it("schedules future notifications with TimestampTrigger and handles unsupported browsers", async () => {
    const scheduled = [];
    const registration = {
      getNotifications: async () => [],
      showNotification: async (title, options) => scheduled.push({ title, options }),
    };
    class TimestampTrigger {
      constructor(timestamp) { this.timestamp = timestamp; }
    }
    const events = [{ key: "task-1", title: "Meeting", kind: "Reminder", when: 2000 }];

    await expect(syncNotificationTriggers(registration, events, TimestampTrigger, 1000))
      .resolves.toEqual({ supported: true, scheduled: 1 });
    expect(scheduled[0].options.showTrigger).toEqual(new TimestampTrigger(2000));
    await expect(syncNotificationTriggers(registration, events, undefined, 1000))
      .resolves.toEqual({ supported: false, scheduled: 0 });
  });

  it("keeps unchanged queued triggers and removes stale future ones", async () => {
    const closed = [];
    const scheduled = [];
    const registration = {
      getNotifications: async () => [
        {
          tag: "zs-trigger:keep",
          data: { when: 2000 },
          title: "ZenSchedule",
          body: "You have a reminder",
          close: () => closed.push("keep"),
        },
        { tag: "zs-trigger:stale", data: { when: 3000 }, close: () => closed.push("stale") },
      ],
      showNotification: async (title, options) => scheduled.push({ title, options }),
    };
    class TimestampTrigger {
      constructor(timestamp) { this.timestamp = timestamp; }
    }

    await syncNotificationTriggers(registration, [
      { key: "keep", kind: "Reminder", when: 2000 },
      { key: "new", title: "New", kind: "Task", when: 4000 },
    ], TimestampTrigger, 1000);

    expect(closed).toEqual(["stale"]);
    expect(scheduled).toHaveLength(1);
    expect(scheduled[0].options.tag).toBe("zs-trigger:new");
  });
});

describe("validation", () => {
  const context = {
    today: "2026-02-10", nowMin: 600, items: [{ id: "p1", cat: "Personal", title: "Existing task", date: "2026-02-10" }],
  };

  it("runs every declared validation check and handles valid values", () => {
    expect(Object.keys(CHECKS)).toEqual([
      "required", "length", "pattern", "range", "dateValid", "unique",
    ]);
    expect(CHECKS.required("", { label: "Title" })).toBe("Title is required");
    expect(CHECKS.length("x", { label: "Title", min: 2, max: 10 })).toContain("Title must be 2–10 characters");
    expect(CHECKS.pattern("123", { label: "Title", re: /[a-z]/, msg: "needs letters" })).toBe("Title needs letters");
    expect(CHECKS.range("1.5", { label: "Quantity", min: 1, max: 9 })).toContain("whole number");
    expect(CHECKS.dateValid("2026-02-30", { label: "Date" })).toBe("Date is not a valid date");
    expect(CHECKS.dateValid("2026-02-09", { label: "Date" })).toBeNull();
    expect(CHECKS.unique("Existing task", {
      label: "Title", cat: "Personal", data: { date: "2026-02-10" }, ctx: context,
    })).toContain("already exists");
    expect(CHECKS.required("Task", { label: "Title" })).toBeNull();
    expect(CHECKS.range("", { label: "Quantity", min: 1, max: 9 })).toBeNull();
  });

  it("applies stricter Personal rules and default rules to other categories", () => {
    expect(RULES.Personal.title).not.toEqual(RULES.default.title);
    expect(validate("Personal", { title: "x", date: "2026-02-10", time: 600 }, context).title)
      .toContain("3–30 characters");
    expect(validate("Official", { title: "x", date: "2026-02-10", time: 600 }, context)).toEqual({});
    expect(validate("Official", { title: "x", date: "2026-02-09", time: 599 }, context)).toEqual({});
    expect(validate("Personal", { title: "Past task", date: "2026-02-09", time: 599 }, context)).toEqual({});
    expect(validate("Personal", { title: "Existing task", date: "2026-02-10", time: 600 }, context).title)
      .toContain("already exists");
  });
});

describe("parsers and identifiers", () => {
  it("parses long DDMMMYY and short quick-command formats", () => {
    const long = parse("=PT Dinner,with friends,14oct26,21:00,120,High", []);
    expect(long).toMatchObject({
      code: "PT", title: "Dinner", notes: "with friends", date: "2026-10-14",
      time: "21:00", dur: 120, pr: "High", dateBad: false,
    });
    const short = parse("=OT Submit report,2026-10-14 09:30 high priority", []);
    expect(short).toMatchObject({ code: "OT", title: "Submit report", date: "2026-10-14", time: "09:30", pr: "high", id: "OT001-a3f0" });
    expect(parse("")).toBeNull();
    expect(parse("=XX invalid", [])).toBeNull();
  });

  it("generates IDs from the highest extant suffix after deletions", () => {
    expect(nextId("PT", [{ id: "PT001" }, { id: "PT003" }])).toBe("PT004-a3f0");
    expect(nextId("PT", [{ id: "PT001" }, { id: "PT003" }, { id: "PT004x" }])).toBe("PT004-a3f0");
    expect(parse("=PT New task", [{ id: "PT001" }, { id: "PT005" }]).id).toBe("PT006-a3f0");
  });

  it("finds the highest numeric suffix across legacy and device-scoped task IDs", () => {
    expect(nextId("PT", [
      { id: "PT004-a3f0" },
      { id: "PT008" },
      { id: "PT006-zzzz" },
    ])).toBe("PT009-a3f0");
  });

  it("generates different next task IDs for devices with identical task state", () => {
    const items = [{ id: "PT014" }];
    const makeStorage = (deviceId) => ({
      getItem: (key) => key === "zs_device_id" ? deviceId : null,
      setItem: () => {},
    });

    vi.stubGlobal("localStorage", makeStorage("aaaa"));
    const first = nextId("PT", items);
    vi.stubGlobal("localStorage", makeStorage("bbbb"));
    const second = nextId("PT", items);

    expect(first).toBe("PT015-aaaa");
    expect(second).toBe("PT015-bbbb");
    expect(first).not.toBe(second);
  });

  it("parses notification arguments and relative dates", () => {
    expect(parseNotifArgs('"Dentist" tomorrow 09:30', "2026-02-10"))
      .toEqual({ title: "Dentist", date: "2026-02-11", minutes: 570 });
    expect(parseNotifArgs("Pay rent 31/02/2026 10:00", "2026-02-10"))
      .toEqual({ title: "Pay rent", date: null, minutes: 600 });
    expect(parseNotifArgs("", "2026-02-10")).toEqual({ title: "", date: null, minutes: null });
  });

  it("parses voice amounts, AM/PM, tomorrow, and weekdays", () => {
    expect(parseVoice("Pay electricity 1,250 LKR tomorrow 8:30 pm", {
      baseCur: "LKR", today: "2026-02-10", weekday: 2,
    })).toMatchObject({ title: "Pay electricity", date: "2026-02-11", time: 1230, code: "FI", amt: 1250, cur: "LKR" });
    expect(parseVoice("Doctor appointment on Friday at 9 am", {
      baseCur: "USD", today: "2026-02-10", weekday: 2,
    })).toMatchObject({ title: "Doctor appointment", date: "2026-02-13", time: 540, code: "OM" });
    expect(parseVoice("Buy groceries USD 25", {
      baseCur: "LKR", today: "2026-02-10", weekday: 2,
    })).toMatchObject({ amt: 25, cur: "USD", code: "FI" });
  });
});

describe("finance and migration", () => {
  it("loads the legacy key with an older schema and migrates it to the current version", () => {
    const saved = { version: Math.max(1, STORAGE_SCHEMA_VERSION - 1), budget: 100 };
    const originalLocalStorage = globalThis.localStorage;
    let stored = null;
    globalThis.localStorage = {
      setItem: (key, value) => { if (key === LS_KEY) stored = value; },
      getItem: (key) => key === LS_KEY ? stored : null,
    };

    try {
      globalThis.localStorage.setItem(LS_KEY, JSON.stringify(saved));
      const loaded = readJson(LS_KEY);
      expect(migrate(loaded, { budget: 0 }).version).toBe(STORAGE_SCHEMA_VERSION);
    } finally {
      if (originalLocalStorage === undefined) delete globalThis.localStorage;
      else globalThis.localStorage = originalLocalStorage;
    }
  });

  it("converts amounts and orders task priorities", () => {
    expect(baseAmt({ amt: 100, cur: "USD", rate: 300 }, "LKR")).toBe(30000);
    expect(baseAmt({ amt: 100, cur: "LKR", rate: 300 }, "LKR")).toBe(100);
    expect([{ pri: "Low", t: 1 }, { pri: "High", t: 5 }, { pri: "High", t: 2 }].sort(byPriority))
      .toEqual([{ pri: "High", t: 2 }, { pri: "High", t: 5 }, { pri: "Low", t: 1 }]);
  });

  it("migrates invalid or missing saved values to typed defaults", () => {
    const defaults = { extras: [], done: {}, budget: 100, compact: false, baseCur: "LKR" };
    expect(migrate({ extras: "bad", done: [], budget: "100", compact: true }, defaults))
      .toMatchObject({ version: STORAGE_SCHEMA_VERSION, extras: [], done: {}, budget: 100, compact: true, baseCur: "LKR" });
    expect(migrate(null, defaults)).toEqual({});
    expect(migrate({ extras: [{ id: "PT001" }], budget: 200 }, defaults))
      .toMatchObject({ version: STORAGE_SCHEMA_VERSION, extras: [{ id: "PT001" }], budget: 200, compact: false });
  });

  it("bumps the saved-data schema and migrates medication shapes", () => {
    expect(migrate({ medications: "bad" }, { medications: [] }).version).toBe(STORAGE_SCHEMA_VERSION);
    expect(migrateMedications([
      { id: "m1", name: "Metformin", dose: "500 mg", meal: "Breakfast", off: 0, freq: [1, 1, 1, 1, 1, 0, 0], total: 30, day: 28 },
    ])).toEqual([
      expect.objectContaining({
        id: "m1", name: "Metformin", dose: "500 mg", meal: "Breakfast", off: 0,
        days: [1, 1, 1, 1, 1, 0, 0], total: 30, day: 28, fasting: false,
      }),
    ]);
  });

  it("normalizes medication supply and identifies refills at three or fewer days", () => {
    expect(normalizeMedication({ id: "m1", name: "Aspirin", total: "10", day: "12", days: [1, 0] }))
      .toMatchObject({ total: 10, day: 10, days: [1, 0, 1, 1, 1, 1, 1] });
    expect(medicationDaysRemaining({ total: 30, day: 28 })).toBe(2);
    expect(medicationRefillNeeded({ total: 30, day: 28 })).toBe(true);
    expect(medicationRefillNeeded({ total: 30, day: 20 })).toBe(false);
  });

  it("selects only one recurring item or the item and future occurrences", () => {
    const items = [
      { id: "h1", seriesId: "series-a", date: "2026-10-01" },
      { id: "h2", seriesId: "series-a", date: "2026-10-08" },
      { id: "h3", seriesId: "series-a", date: "2026-10-15" },
      { id: "h4", seriesId: "series-b", date: "2026-10-08" },
    ];
    expect(taskSeriesTargets(items, items[1], "one").map((item) => item.id)).toEqual(["h2"]);
    expect(taskSeriesTargets(items, items[1], "future").map((item) => item.id)).toEqual(["h2", "h3"]);
    expect(removeTaskTargets(items, taskSeriesTargets(items, items[1], "future")).map((item) => item.id))
      .toEqual(["h1", "h4"]);
  });

  it("calculates overdue, skipped, and done task statuses", () => {
    const tasks = [
      { id: "done", date: "2026-10-01", t: 540, dur: 30 },
      { id: "skipped", date: "2026-10-01", t: 600, dur: 30 },
      { id: "overdue", date: "2026-10-01", t: 660, dur: 30 },
      { id: "pending", date: "2026-10-03", t: 540, dur: 30 },
    ];
    expect(taskStatus(tasks[2], {}, {}, { today: "2026-10-02", nowMin: 800 })).toBe("Overdue");
    expect(taskStatus(tasks[3], {}, {}, { today: "2026-10-02", nowMin: 800 })).toBe("Pending");
    expect(taskStatusCounts(tasks, { done: "2026-10-01" }, { skipped: "2026-10-01" }, { today: "2026-10-02", nowMin: 800 }))
      .toEqual({ done: 1, skipped: 1, overdue: 1, pending: 1, denominator: 2 });
  });
});
