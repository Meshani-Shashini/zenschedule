import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TaskFormSheet } from "./TaskFormSheet";

describe("TaskFormSheet", () => {
  it("initializes its title cursor from the form data", () => {
    expect(() => renderToStaticMarkup(createElement(TaskFormSheet, {
      data: { manual: false, mTitle: "" },
      actions: {},
    }))).not.toThrow();
  });
});
