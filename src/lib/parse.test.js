/** @vitest-environment jsdom */

import { describe, expect, it } from "vitest";
import { parseDMMMY, parseShortcode } from "./parse";

describe("shortcode parsing", () => {
  it("parses a complete comma-delimited schedule and generates a device-scoped ID", () => {
    const parsed = parseShortcode("=PTDinner,withfriends,01jan27,21:00,120,High");

    expect(parsed).toMatchObject({
      code: "PT",
      cat: "Personal",
      title: "Dinner",
      notes: "withfriends",
      date: "2027-01-01",
      time: "21:00",
      dur: 120,
      pr: "High",
    });
    expect(parsed.id).toMatch(/^PT001-[a-z0-9]{4}$/);
  });

  it("rejects incomplete or invalid shortcode fields", () => {
    expect(parseShortcode("=PTDinner,notes,01jan27,25:00,120,High")).toBeNull();
    expect(parseShortcode("=PTDinner,notes,31feb27,21:00,120,High")).toBeNull();
    expect(parseShortcode("=PTDinner,notes,01jan27,21:00,0,High")).toBeNull();
    expect(parseShortcode("=PTDinner,notes,01jan27,21:00,120,Urgent")).toBeNull();
  });

  it("preserves date conversion and uses existing task IDs when generating the preview ID", () => {
    expect(parseDMMMY("01jan27")).toBe("2027-01-01");
    const parsed = parseShortcode("=PTDinner,notes,01jan27,21:00,120,High", [{ id: "PT004-a3f0" }]);
    expect(parsed.id).toMatch(/^PT005-[a-z0-9]{4}$/);
  });
});
