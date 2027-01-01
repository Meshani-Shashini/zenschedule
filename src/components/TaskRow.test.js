import { describe, expect, it } from "vitest";
import { taskAccent } from "./TaskRow";

describe("task timeline category accents", () => {
  it("uses the dedicated category colors and prioritizes meeting types", () => {
    expect(taskAccent({ code: "PT" })).toBe("#2563EB");
    expect(taskAccent({ code: "OM" })).toBe("#8B5CF6");
    expect(taskAccent({ code: "HC" })).toBe("#EF4444");
    expect(taskAccent({ code: "FN" })).toBe("#F97316");
    expect(taskAccent({ code: "PS" })).toBe("#10B981");
    expect(taskAccent({ code: "HM" })).toBe("#F59E0B");
    expect(taskAccent({ code: "FI" })).toBe("#16A34A");
    expect(taskAccent({ code: "MT" })).toBe("#0D9488");
    expect(taskAccent({ code: "EN" })).toBe("#EC4899");
    expect(taskAccent({ entry_type: "WORK_CALL", cat: "Official" })).toBe("#8B5CF6");
  });
});
