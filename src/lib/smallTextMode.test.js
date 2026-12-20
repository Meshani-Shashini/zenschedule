/** @vitest-environment jsdom */

import { afterEach, describe, expect, it } from "vitest";
import { applyFontSize, applySmallTextMode } from "./smallTextMode";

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

  describe("font size scale", () => {
    it("sets the requested WhatsApp-style scale", () => {
      const root = document.documentElement;
      root.removeAttribute("data-font-size");
      root.style.removeProperty("--zs-font-scale");
      root.style.removeProperty("--fs-scale");

      applyFontSize("small", root);
      expect(root.dataset.fontSize).toBe("small");
      expect(root.style.getPropertyValue("--zs-font-scale")).toBe("0.92");

      applyFontSize("large", root);
      expect(root.dataset.fontSize).toBe("large");
      expect(root.style.getPropertyValue("--zs-font-scale")).toBe("1.12");

      applyFontSize("medium", root);
      expect(root.dataset.fontSize).toBe("medium");
      expect(root.style.getPropertyValue("--zs-font-scale")).toBe("1");
    });
  });
});
