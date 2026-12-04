import { describe, expect, it } from "vitest";
import { repeatDates } from "./repeat";

describe("repeatDates", () => {
  it("generates seven daily chore dates", () => {
    expect(repeatDates("2026-12-04", "daily", 7)).toEqual([
      "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07",
      "2026-12-08", "2026-12-09", "2026-12-10",
    ]);
  });

  it("generates four weekly chore dates", () => {
    expect(repeatDates("2026-12-04", "weekly", 4)).toEqual([
      "2026-12-04", "2026-12-11", "2026-12-18", "2026-12-25",
    ]);
  });

  it("generates six monthly bill dates and clamps month ends from the original date", () => {
    expect(repeatDates("2027-01-31", "monthly", 6)).toEqual([
      "2027-01-31", "2027-02-28", "2027-03-31",
      "2027-04-30", "2027-05-31", "2027-06-30",
    ]);
  });
});
