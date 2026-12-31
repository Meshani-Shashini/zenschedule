/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReportsView } from "./ReportsView";

const mount = (props) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(createElement(ReportsView, props)));
  return {
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
};

const reportProps = (overrides = {}) => ({
  data: {
    C: { am: "var(--am)", em: "var(--em)", red: "var(--red)" },
    adh: [],
    baseCur: "LKR",
    done: {},
    fmt: (time) => `${time}`,
    fm: (amount) => `${amount}`,
    monthCounts: { done: 1, skipped: 0, overdue: 0, pending: 2, denominator: 2 },
    monthKey: "2026-12",
    net: 300,
    nowMin: 600,
    repCats: ["All", "Personal"],
    repF: { p: "month", c: "All" },
    repRows: [{ id: "task-1", date: "2026-12-04", t: 540, cat: "Personal", title: "Test task" }],
    skipped: {},
    taskStatus: () => "Done",
    todayNow: "2026-12-04",
    totExp: 200,
    totInc: 500,
  },
  actions: {
    exportCsv: vi.fn(),
    openHistory: vi.fn(),
    openVitals: vi.fn(),
    setRepF: vi.fn(),
    shareToday: vi.fn(),
  },
  lockedContent: null,
  ...overrides,
});

afterEach(() => {
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  document.body.innerHTML = "";
});

describe("ReportsView", () => {
  it("offers CSV export without a PDF export action", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const screen = mount(reportProps());

    expect(screen.container.textContent).toContain("Export CSV");
    expect(screen.container.textContent).not.toContain("Export PDF");

    screen.unmount();
  });

  it("keeps the existing period filter behavior and renders grouped task details", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const props = reportProps();
    const screen = mount(props);
    const allTime = screen.container.querySelector('[role="radio"][aria-checked="false"]');
    const categoryPicker = screen.container.querySelector('[aria-label="Category filter"]');

    act(() => allTime.click());

    expect(props.actions.setRepF).toHaveBeenCalledWith({ p: "all", c: "All" });
    expect(categoryPicker.getAttribute("aria-haspopup")).toBe("dialog");
    expect(screen.container.textContent).toContain("4 Dec");
    expect(screen.container.textContent).toContain("Test task");
    expect(screen.container.textContent).toContain("Pending");

    act(() => categoryPicker.click());
    const personalCategory = Array.from(document.body.querySelectorAll("button"))
      .find((button) => button.textContent.trim() === "Personal");
    act(() => personalCategory.click());
    expect(props.actions.setRepF).toHaveBeenNthCalledWith(2, { p: "month", c: "Personal" });

    const exportCsv = Array.from(screen.container.querySelectorAll("button"))
      .find((button) => button.textContent.includes("Export CSV"));
    act(() => exportCsv.click());
    expect(props.actions.exportCsv).toHaveBeenCalledOnce();
    screen.unmount();
  });

  it("returns locked content without rendering report controls", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const lockedContent = createElement("p", null, "Reports locked");
    const screen = mount(reportProps({ lockedContent }));

    expect(screen.container.textContent).toBe("Reports locked");
    expect(screen.container.querySelector('[aria-label="Category filter"]')).toBeNull();
    screen.unmount();
  });
});
