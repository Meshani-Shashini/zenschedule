/** @vitest-environment jsdom */

import { afterEach, describe, expect, it } from "vitest";
import { applySmallTextMode } from "./smallTextMode";

afterEach(() => {
  document.documentElement.className = "";
  document.documentElement.style.removeProperty("--fs-scale");
});

describe("small text mode", () => {
  it("applies and removes the text scale on the root immediately", () => {
    const root = document.documentElement;

    applySmallTextMode(true, root);
    expect(root.classList.contains("small-text-mode")).toBe(true);
    expect(root.classList.contains("compact-mode")).toBe(true);
    expect(root.style.getPropertyValue("--fs-scale")).toBe("0.88");

    applySmallTextMode(false, root);
    expect(root.classList.contains("small-text-mode")).toBe(false);
    expect(root.classList.contains("compact-mode")).toBe(false);
    expect(root.style.getPropertyValue("--fs-scale")).toBe("1");
  });
});
