import { describe, expect, it } from "vitest";
import { findFirstAvailableSlot, getFreeSlots } from "./autoFit";

describe("Auto-Schedule placement", () => {
  it("finds gaps around fixed tasks and medication alert buffers", () => {
    const date = "2026-12-31";
    const dayStart = Math.floor(new Date(`${date}T09:00:00`).getTime() / 1000);
    const slot = findFirstAvailableSlot(30, date, {
      workHoursStart: "09:00",
      workHoursEnd: "12:00",
      fixedTasks: [{ is_fixed_time: 1, start_epoch: dayStart, end_epoch: dayStart + 3600 }],
      medEvents: [{ epoch: dayStart + 9000 }],
    });
    expect(slot).toEqual({ start_epoch: dayStart + 3600, end_epoch: dayStart + 5400 });
  });

  it("keeps the fifteen-minute medication alert buffer blocked while sweeping fixed tasks", () => {
    const date = "2026-12-31";
    const dayStart = Math.floor(new Date(`${date}T09:00:00`).getTime() / 1000);
    const slot = findFirstAvailableSlot(60, date, {
      workHoursStart: "09:00",
      workHoursEnd: "13:30",
      fixedTasks: [
        { is_fixed_time: 1, start_epoch: dayStart, end_epoch: dayStart + 1800 },
        { is_fixed_time: 1, start_epoch: dayStart + 9000, end_epoch: dayStart + 10800 },
      ],
      medEvents: [{ epoch: dayStart + 3600 }],
    });
    expect(slot).toEqual({ start_epoch: dayStart + 4500, end_epoch: dayStart + 8100 });
  });

  it("returns null when no gap fits and exposes available free slots", () => {
    const date = "2026-12-31";
    const start = Math.floor(new Date(`${date}T09:00:00`).getTime() / 1000);
    const options = {
      workHoursStart: "09:00",
      workHoursEnd: "18:00",
      fixedTasks: [{ is_fixed_time: 1, start_epoch: start, end_epoch: start + 9 * 3600 }],
    };
    expect(findFirstAvailableSlot(15, date, options)).toBeNull();
    expect(getFreeSlots(date, options)).toEqual([]);
  });
});
