import { describe, expect, it } from "vitest";
import { addDays, addMon, parseDateS, streakOf } from "./dates";
import { parse, parseNotifArgs, nextId } from "./parse";
import { baseAmt } from "./finance";
import { byPriority } from "./priority";
import { maskDate, fmt, parseTimeS } from "./time";
import { migrate } from "./storage";
import { CHECKS, RULES, validate } from "./validate";
import { inWH, whSpan, whStats } from "./workingHours";
import { parseVoice } from "./voice";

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

describe("validation", () => {
  const context = {
    today: "2026-02-10", nowMin: 600, items: [{ id: "p1", cat: "Personal", title: "Existing task", date: "2026-02-10" }],
  };

  it("runs every declared validation check and handles valid values", () => {
    expect(Object.keys(CHECKS)).toEqual([
      "required", "length", "pattern", "range", "dateValid", "dateNotPast", "timeNotPast", "unique",
    ]);
    expect(CHECKS.required("", { label: "Title" })).toBe("Title is required");
    expect(CHECKS.length("x", { label: "Title", min: 2, max: 10 })).toContain("Title must be 2–10 characters");
    expect(CHECKS.pattern("123", { label: "Title", re: /[a-z]/, msg: "needs letters" })).toBe("Title needs letters");
    expect(CHECKS.range("1.5", { label: "Quantity", min: 1, max: 9 })).toContain("whole number");
    expect(CHECKS.dateValid("2026-02-30", { label: "Date" })).toBe("Date is not a valid date");
    expect(CHECKS.dateNotPast("2026-02-09", { label: "Date", ctx: context })).toContain("cannot be in the past");
    expect(CHECKS.timeNotPast(599, { label: "Time", data: { date: context.today }, ctx: context })).toContain("already passed");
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
    expect(short).toMatchObject({ code: "OT", title: "Submit report", date: "2026-10-14", time: "09:30", pr: "high", id: "OT001" });
    expect(parse("")).toBeNull();
    expect(parse("=XX invalid", [])).toBeNull();
  });

  it("generates IDs from the highest extant suffix after deletions", () => {
    expect(nextId("PT", [{ id: "PT001" }, { id: "PT003" }])).toBe("PT004");
    expect(nextId("PT", [{ id: "PT001" }, { id: "PT003" }, { id: "PT004x" }])).toBe("PT004");
    expect(parse("=PT New task", [{ id: "PT001" }, { id: "PT005" }]).id).toBe("PT006");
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
  it("converts amounts and orders task priorities", () => {
    expect(baseAmt({ amt: 100, cur: "USD", rate: 300 }, "LKR")).toBe(30000);
    expect(baseAmt({ amt: 100, cur: "LKR", rate: 300 }, "LKR")).toBe(100);
    expect([{ pri: "Low", t: 1 }, { pri: "High", t: 5 }, { pri: "High", t: 2 }].sort(byPriority))
      .toEqual([{ pri: "High", t: 2 }, { pri: "High", t: 5 }, { pri: "Low", t: 1 }]);
  });

  it("migrates invalid or missing saved values to typed defaults", () => {
    const defaults = { extras: [], done: {}, budget: 100, compact: false, baseCur: "LKR" };
    expect(migrate({ extras: "bad", done: [], budget: "100", compact: true }, defaults))
      .toMatchObject({ version: 1, extras: [], done: {}, budget: 100, compact: true, baseCur: "LKR" });
    expect(migrate(null, defaults)).toEqual({});
    expect(migrate({ extras: [{ id: "PT001" }], budget: 200 }, defaults))
      .toMatchObject({ version: 1, extras: [{ id: "PT001" }], budget: 200, compact: false });
  });
});
