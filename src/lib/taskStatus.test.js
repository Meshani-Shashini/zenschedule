import { afterEach, describe, expect, it, vi } from "vitest";
import { at, makeTask } from "../test/helpers";
import { taskStatus, taskStatusCounts } from "./taskStatus";

const today = "2026-12-04";

const freezeAt = (isoDateTime) => {
  vi.useFakeTimers();
  vi.setSystemTime(at(isoDateTime));
  return { timestamp: Date.now() };
};

afterEach(() => {
  vi.useRealTimers();
});

describe("taskStatus", () => {
  it("lets Done take precedence over Skipped and Overdue", () => {
    const now = freezeAt("2026-12-05T12:00:00");
    const task = makeTask({ id: "done", date: today, t: 12 * 60 });

    expect(taskStatus(task, { done: true }, { done: true }, now)).toBe("Done");
  });

  it("returns Skipped when marked skipped but not done", () => {
    const now = freezeAt("2026-12-05T12:00:00");
    const task = makeTask({ id: "skip", date: today, t: 12 * 60 });

    expect(taskStatus(task, {}, { skip: true }, now)).toBe("Skipped");
  });

  it("returns Overdue after the scheduled task has ended", () => {
    const now = freezeAt("2026-12-04T12:31:00");

    expect(taskStatus(makeTask({ date: today, t: 12 * 60 }), {}, {}, now)).toBe("Overdue");
  });

  it("returns Pending for a future task today", () => {
    const now = freezeAt("2026-12-04T10:00:00");

    expect(taskStatus(makeTask({ date: today, t: 12 * 60 }), {}, {}, now)).toBe("Pending");
  });

  it("returns Pending for a task later today before its scheduled time", () => {
    const now = new Date(freezeAt(`${today}T11:59:00`).timestamp);

    expect(taskStatus(
      makeTask({ date: today, t: 12 * 60 }),
      {},
      {},
      { today, nowMin: now.getHours() * 60 + now.getMinutes() },
    )).toBe("Pending");
  });

  it("characterizes status immediately before, at, and after the scheduled minute", () => {
    const task = makeTask({ date: today, t: 12 * 60, dur: 30 });
    const statuses = ["11:59", "12:00", "12:01"].map((time) => {
      const now = freezeAt(`${today}T${time}:00`);
      return taskStatus(task, {}, {}, now);
    });

    // NOTE: possible bug — a task remains Pending just after its scheduled start because status checks its end time.
    expect(statuses).toEqual(["Pending", "Pending", "Pending"]);
  });

  it("treats the exact task end as Pending and the following minute as Overdue", () => {
    const task = makeTask({ date: today, t: 12 * 60, dur: 1 });

    expect(taskStatus(task, {}, {}, freezeAt(`${today}T12:01:00`))).toBe("Pending");
    expect(taskStatus(task, {}, {}, freezeAt(`${today}T12:02:00`))).toBe("Overdue");
  });

  it("handles a task scheduled at 23:59 across midnight", () => {
    const task = makeTask({ date: today, t: 23 * 60 + 59, dur: 1 });

    expect(taskStatus(task, {}, {}, freezeAt(`${today}T23:59:00`))).toBe("Pending");
    expect(taskStatus(task, {}, {}, freezeAt("2026-12-05T00:00:00"))).toBe("Pending");
    expect(taskStatus(task, {}, {}, freezeAt("2026-12-05T00:01:00"))).toBe("Overdue");
  });

  it("returns Overdue for an unfinished task from yesterday", () => {
    expect(taskStatus(
      makeTask({ date: "2026-12-03", t: 12 * 60 }),
      {},
      {},
      freezeAt(`${today}T00:00:00`),
    )).toBe("Overdue");
  });

  it("returns Pending for unscheduled or backlog items", () => {
    expect(taskStatus(makeTask({ date: "", t: null }))).toBe("Pending");
    expect(taskStatus(makeTask({ date: today, t: null }))).toBe("Pending");
    expect(taskStatus(makeTask({ date: null, t: 12 * 60 }))).toBe("Pending");
  });

  it("does not throw when state maps or now are omitted or empty", () => {
    const task = makeTask();

    expect(() => taskStatus(task)).not.toThrow();
    expect(() => taskStatus(task, {}, {}, {})).not.toThrow();
    expect(taskStatus(task)).toBe("Pending");
  });
});

describe("taskStatusCounts", () => {
  it("returns zero counts for an empty task list", () => {
    expect(taskStatusCounts([])).toEqual({
      done: 0,
      skipped: 0,
      overdue: 0,
      pending: 0,
      denominator: 0,
    });
  });

  it("counts a mixed list and includes every task in the status sum", () => {
    const tasks = [
      makeTask({ id: "done", date: today, t: 12 * 60 }),
      makeTask({ id: "skip", date: today, t: 12 * 60 }),
      makeTask({ id: "late", date: "2026-12-03", t: 12 * 60 }),
      makeTask({ id: "future", date: today, t: 14 * 60 }),
    ];
    const counts = taskStatusCounts(
      tasks,
      { done: true },
      { skip: true },
      freezeAt(`${today}T12:31:00`),
    );

    expect(counts).toEqual({ done: 1, skipped: 1, overdue: 1, pending: 1, denominator: 2 });
    expect(counts.done + counts.skipped + counts.overdue + counts.pending).toBe(tasks.length);
  });

  it("applies duplicate-ID status maps to each item and counts undated items", () => {
    const tasks = [
      makeTask({ id: "duplicate", date: today, t: 12 * 60 }),
      makeTask({ id: "duplicate", date: "", t: null }),
      makeTask({ id: "backlog", date: "", t: null }),
    ];
    const counts = taskStatusCounts(tasks, { duplicate: true });

    // NOTE: possible bug — an unscheduled backlog item increases pending and denominator counts.
    expect(counts).toEqual({ done: 2, skipped: 0, overdue: 0, pending: 1, denominator: 1 });
    expect(counts.done + counts.skipped + counts.overdue + counts.pending).toBe(tasks.length);
  });
});
