import { describe, expect, it } from "vitest";
import { toRecords } from "./syncEngine";
import {
  getSectionVisibility,
  hideAllSections,
  showAllSections,
  toggleSection,
} from "./sectionVisibility";

const categories = ["Health", "Personal", "Finance"];

describe("section visibility actions", () => {
  it("shows all rendered categories and disables Show all when already visible", () => {
    const next = showAllSections({ Health: true, Personal: true, Other: true }, categories);
    expect(next).toEqual({ Other: true });
    expect(getSectionVisibility(next, categories)).toMatchObject({
      visibleCount: 3,
      showAllDisabled: true,
      hideAllDisabled: false,
    });
  });

  it("hides all except the first rendered category and disables Hide all at one visible", () => {
    const next = hideAllSections({}, categories);
    expect(next).toEqual({ Personal: true, Finance: true });
    expect(getSectionVisibility(next, categories)).toMatchObject({
      visibleCount: 1,
      showAllDisabled: false,
      hideAllDisabled: true,
    });
  });

  it("toggles one category without changing the displayed counts", () => {
    const items = [
      { cat: "Health" },
      { cat: "Health" },
      { cat: "Personal" },
    ];
    const getCounts = () => categories
      .map((category) => [category, items.filter((item) => item.cat === category).length]);
    const countsBefore = getCounts();
    const off = toggleSection({}, "Personal");
    expect(off.Personal).toBe(true);
    expect(toggleSection(off, "Personal").Personal).toBe(false);
    expect(getCounts()).toEqual(countsBefore);
  });

  it("advances updatedAt for changed off keys through the sync record path", () => {
    const previousRecords = toRecords({
      off: { Health: false, Personal: false },
      savedAt: 100,
    });
    const nextRecords = toRecords({
      off: hideAllSections({ Health: false, Personal: false }, ["Health", "Personal"]),
      savedAt: 200,
      __syncRecords: previousRecords,
    });
    const offRecords = nextRecords.filter((record) => record.collection === "off");

    expect(offRecords).toContainEqual(expect.objectContaining({
      id: "Health",
      deleted: true,
      updatedAt: 200,
    }));
    expect(offRecords).toContainEqual(expect.objectContaining({
      id: "Personal",
      value: true,
      deleted: false,
      updatedAt: 200,
    }));
  });
});
