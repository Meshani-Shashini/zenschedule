import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { QuickAddSheet } from "./QuickAddSheet";

describe("QuickAddSheet", () => {
  it("uses a parsed duration in the preview when details are untouched", () => {
    const markup = renderToStaticMarkup(createElement(QuickAddSheet, {
      open: true,
      text: "Write report for 2 hours",
      setText: () => {},
      workHoursStart: "09:00",
      workHoursEnd: "18:00",
      onClose: () => {},
      onSave: () => {},
      onVoice: () => {},
    }));

    expect(markup).toContain("120 min");
  });
});
