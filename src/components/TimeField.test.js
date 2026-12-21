/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TimeField } from "./TimeField";

const mount = (element) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(element));
  return {
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
};

const setInput = (input, value) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

afterEach(() => {
  vi.unstubAllGlobals();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  document.body.innerHTML = "";
});

describe("TimeField", () => {
  it.each([
    ["07:43", 463],
    ["23:59", 1439],
    ["00:01", 1],
  ])("accepts every minute: %s", (text, minutes) => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onChange = vi.fn();
    const screen = mount(createElement(TimeField, {
      value: 0,
      onChange,
      onValidityChange: vi.fn(),
    }));

    setInput(screen.container.querySelector("#time-field"), text);

    expect(onChange).toHaveBeenCalledWith(minutes);
    screen.unmount();
  });

  it("shows the exact invalid-time error", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const onChange = vi.fn();
    const screen = mount(createElement(TimeField, {
      value: 0,
      onChange,
      onValidityChange: vi.fn(),
    }));

    setInput(screen.container.querySelector("#time-field"), "24:00");

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.container.textContent).toContain("Enter a valid time (00:00-23:59)");
    screen.unmount();
  });
});
