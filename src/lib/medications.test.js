import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  medicationDaysRemaining,
  medicationRefillNeeded,
  migrateMedications,
  normalizeMedication,
} from "./medications";

const medicine = (overrides = {}) => ({
  id: "med-1",
  name: "Medicine",
  total: 10,
  day: 0,
  ...overrides,
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  vi.stubGlobal("localStorage", {
    getItem: (key) => key === "zs_device_id" ? "a3f0" : null,
    setItem: () => {},
  });
  vi.spyOn(Math, "random").mockReturnValue(0);
});

describe("normalizeMedication", () => {
  it("normalizes legacy freq arrays and pads the week with enabled days", () => {
    expect(normalizeMedication({
      id: "legacy",
      name: "  Aspirin ",
      freq: [true, 0, "yes"],
    })).toMatchObject({
      id: "legacy",
      name: "Aspirin",
      days: [1, 0, 1, 1, 1, 1, 1],
    });
  });

  it("prefers days over legacy freq, maps truthy values, and truncates to seven days", () => {
    expect(normalizeMedication({
      name: "Medicine",
      days: [0, "yes", false, 1, 1, 1, 1, 1],
      freq: Array(7).fill(0),
    }).days).toEqual([0, 1, 0, 1, 1, 1, 1]);
  });

  it("fills missing fields with the implementation defaults", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(0));

    expect(normalizeMedication({ name: "Medicine" })).toMatchObject({
      id: expect.stringMatching(/^med-[a-z0-9]+a3f000$/),
      name: "Medicine",
      dose: "",
      meal: "Breakfast",
      off: 0,
      days: Array(7).fill(1),
      total: 0,
      day: 0,
      fasting: false,
    });
  });

  it("preserves valid sync metadata when normalizing and migrating medications", () => {
    const tombstone = {
      id: "med-deleted",
      name: "Medicine",
      updatedAt: 123,
      deleted: true,
    };

    expect(normalizeMedication(tombstone)).toMatchObject({
      id: "med-deleted",
      updatedAt: 123,
      deleted: true,
    });
    expect(migrateMedications([tombstone])[0]).toMatchObject({
      updatedAt: 123,
      deleted: true,
    });
  });

  it("normalizes invalid values and rejects missing or blank names", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(0));

    // NOTE: possible bug — the non-empty string "false" is treated as true.
    expect(normalizeMedication({
      id: 7,
      name: " Medicine ",
      dose: 4,
      meal: "Midnight",
      off: "invalid",
      days: "invalid",
      freq: "invalid",
      total: "invalid",
      day: -2,
      fasting: "false",
    })).toMatchObject({
      id: expect.stringMatching(/^med-[a-z0-9]+a3f000$/),
      name: "Medicine",
      dose: "",
      meal: "Breakfast",
      off: 0,
      days: Array(7).fill(1),
      total: 0,
      day: 0,
      fasting: true,
    });
    expect(normalizeMedication(null)).toBeNull();
    expect(normalizeMedication({ name: "  " })).toBeNull();
  });

  it("preserves a negative off value after flooring it", () => {
    expect(normalizeMedication({ name: "Medicine", off: -1.5 }).off).toBe(-2);
  });

  it("coerces string values for total and day to whole numbers and caps day at total", () => {
    expect(normalizeMedication({
      name: "Medicine",
      total: "5.9",
      day: "9",
      meal: "Dinner",
      dose: "1 tablet",
      fasting: 0,
    })).toMatchObject({
      total: 5,
      day: 5,
      meal: "Dinner",
      dose: "1 tablet",
      fasting: false,
    });
  });
});

describe("migrateMedications", () => {
  it("normalizes entries and removes duplicate IDs and invalid entries", () => {
    expect(migrateMedications([
      medicine({ name: "  First " }),
      medicine({ name: "Duplicate" }),
      { id: "blank", name: "" },
      null,
    ])).toMatchObject([
      { id: "med-1", name: "First" },
    ]);
  });

  it("uses and normalizes the fallback when input is not an array", () => {
    expect(migrateMedications(null, [medicine({ id: "fallback" })])).toMatchObject([
      { id: "fallback", name: "Medicine" },
    ]);
  });

  it("returns an empty array for empty or all-invalid arrays instead of using fallback", () => {
    // NOTE: possible bug — empty or invalid arrays do not use the supplied fallback.
    const fallback = [medicine({ id: "fallback" })];

    expect(migrateMedications([], fallback)).toEqual([]);
    expect(migrateMedications([null, { name: "" }], fallback)).toEqual([]);
  });

  it("keeps separate entries with device-scoped generated IDs", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(0));

    expect(migrateMedications([{ name: "First" }, { name: "Second" }])).toHaveLength(2);
  });
});

describe("medicationDaysRemaining and medicationRefillNeeded", () => {
  it.each([
    [0, true],
    [1, true],
    [3, true],
    [4, false],
  ])("returns refill status for %i remaining doses", (remaining, refillNeeded) => {
    const item = medicine({ total: 10, day: 10 - remaining });

    expect(medicationDaysRemaining(item)).toBe(remaining);
    expect(medicationRefillNeeded(item)).toBe(refillNeeded);
  });

  it("returns zero remaining when consumed exceeds total", () => {
    const item = medicine({ total: 10, day: 12 });

    expect(medicationDaysRemaining(item)).toBe(0);
    expect(medicationRefillNeeded(item)).toBe(true);
  });

  it("characterizes negative and non-numeric inventory values", () => {
    expect(medicationDaysRemaining(medicine({ total: -2, day: 0 }))).toBe(0);
    expect(medicationRefillNeeded(medicine({ total: -2, day: 0 }))).toBe(true);
    // NOTE: possible bug — negative consumed counts increase the reported remaining doses.
    expect(medicationDaysRemaining(medicine({ total: 10, day: -2 }))).toBe(12);
    expect(medicationRefillNeeded(medicine({ total: 10, day: -2 }))).toBe(false);
    expect(medicationDaysRemaining(medicine({ total: "invalid", day: 2 }))).toBe(0);
    expect(medicationRefillNeeded(medicine({ total: "invalid", day: 2 }))).toBe(true);
    expect(medicationDaysRemaining(medicine({ total: 10, day: "invalid" }))).toBe(10);
    expect(medicationRefillNeeded(medicine({ total: 10, day: "invalid" }))).toBe(false);
  });

  it("returns zero for a missing medication", () => {
    expect(medicationDaysRemaining(null)).toBe(0);
    expect(medicationRefillNeeded(null)).toBe(true);
  });
});
