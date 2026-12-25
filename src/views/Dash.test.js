/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dash } from "./Dash";

const mount = (profile) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const openProfileSettings = vi.fn();
  act(() => root.render(createElement(Dash, {
    data: {
      C: { am: "orange", blue: "blue", em: "green", red: "red" },
      baseCur: "USD",
      dDone: 0,
      dOverdue: 0,
      dSkipped: 0,
      dTot: 0,
      dashItems: [],
      effSpan: 480,
      effWH: { end: 1020, start: 540 },
      finAllPend: 0,
      fmt: String,
      fm: String,
      hm: String,
      isOverridden: false,
      monthDone: 0,
      monthOverdue: 0,
      monthSkipped: 0,
      net: 0,
      priBadge: () => null,
      profile,
      wst: { free: 480, over: 0, used: 0 },
    },
    actions: {
      openChecklist: vi.fn(),
      openHabits: vi.fn(),
      openProfileSettings,
    },
  })));
  return {
    container,
    openProfileSettings,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
};

afterEach(() => {
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  document.body.innerHTML = "";
});

describe("Dashboard profile card", () => {
  it("shows the profile name and initials and opens Settings", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount({ name: "Ada Lovelace" });
    const card = screen.container.querySelector('[aria-label="Open profile settings"]');

    expect(card.textContent).toContain("Ada Lovelace");
    expect(card.textContent).toContain("AL");
    act(() => card.click());
    expect(screen.openProfileSettings).toHaveBeenCalledOnce();
    screen.unmount();
  });

  it("prompts to set up a profile when no name is saved", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount({});

    expect(screen.container.textContent).toContain("Set up your profile");
    expect(screen.container.textContent).toContain("SP");
    screen.unmount();
  });
});
