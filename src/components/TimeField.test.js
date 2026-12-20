/** @vitest-environment jsdom */

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { User } from "lucide-react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TimeField } from "./TimeField";
import { TaskFormSheet } from "./TaskFormSheet";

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

describe("TaskFormSheet duration", () => {
  it("changes duration without changing the start time", () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    Element.prototype.scrollIntoView = vi.fn();
    const setMHH = vi.fn();
    const setMMM = vi.fn();
    const setMDur = vi.fn();
    const setMEndS = vi.fn();
    const setDurCustom = vi.fn();
    const C = {
      bg: "var(--bg)", card: "var(--card)", line: "var(--line)", blue: "var(--blue)",
      em: "var(--em)", am: "var(--am)", red: "var(--red)", t1: "var(--t1)",
      t2: "var(--t2)", t3: "var(--t3)", deep: "var(--deep)",
    };
    const data = {
      manual: true, C, CODES: { PT: "Personal" }, TASK_CATEGORIES: [{ code: "PT", label: "Personal", icon: User }],
      cli: "", mMode: "form", mBlocked: false, mSched: true, mHH: "07", mMM: "43",
      preview: null, selDate: "2026-12-18", cliErrs: {}, mCode: "PT", mTitle: "Test",
      LIM: { title: 30, notes: 90 }, QUICK: [], listen: false, SHORTCUTS: {}, recentTitles: [],
      mErrs: {}, mKeys: false, mAlreadyDid: false, mNotes: "", mRem: "default", mRemC: "",
      remLabel: () => "", remDef: {}, grpOf: () => "Personal", mDateS: "18/12/2026",
      dfmt: "DMY", dfErr: "", mDate: "2026-12-18", badge: false, mPastWarning: false,
      hasDuration: true, durCustom: false, mEndS: "", mDur: "30", durEff: 30, defDur: 30,
      selectedDuration: "30", hasEnd: true, endSummary: "", endEff: 493, endErr: "",
      mPri: "Medium", PRI_COL: { Low: C.em, Medium: C.am, High: C.red }, mHeavy: true,
      durErr: "", burnout: false, effWH: { start: 540, end: 1020 }, mTime: 463,
      mHomeWarn: [], choreSug: "once", mRep: "once", mAmt: "", mCur: "USD",
      CURS: ["USD"], mRate: "", baseCur: "USD", mRepM: false, mPay: "Pending",
      mCredit: false, mRc: "", mRcImage: "", mNum: "", toMin: () => null,
      isPastSchedule: () => false, choreRe: /never/,
    };
    const actions = {
      setManual: vi.fn(), runCli: vi.fn(), confirmManual: vi.fn(), discardDraftReceipt: vi.fn(),
      setMMode: vi.fn(), setCli: vi.fn(), cliRef2: { current: null }, fillCli: vi.fn(),
      setMCode: vi.fn(), setMTitle: vi.fn(), expandShortcut: vi.fn(), startVoice: vi.fn(),
      applyTemplate: vi.fn(), pickRecent: vi.fn(), setMKeys: vi.fn(), setMSched: vi.fn(),
      setMAlreadyDid: vi.fn(), setMRepM: vi.fn(), setMRep: vi.fn(), setMNotes: vi.fn(),
      setMRem: vi.fn(), setMRemC: vi.fn(), completeDate: vi.fn(), setMDateS: vi.fn(),
      setMDate: vi.fn(), setCal: vi.fn(), setCalDay: vi.fn(), setMHH, setMMM,
      setMEndS, setDurCustom, setMDur, setMPri: vi.fn(), setMHeavy: vi.fn(),
      setMAmt: vi.fn(), setMCur: vi.fn(), setMRate: vi.fn(), getRate: vi.fn(),
      setMPay: vi.fn(), setMCredit: vi.fn(), pickRc: vi.fn(), press: vi.fn(),
    };
    const screen = mount(createElement(TaskFormSheet, { data, actions }));
    const chip = [...screen.container.querySelectorAll("button")]
      .find((button) => button.textContent.trim() === "45m");

    act(() => chip.click());

    expect(setMDur).toHaveBeenCalledWith("45");
    expect(setMEndS).toHaveBeenCalledWith("");
    expect(setDurCustom).toHaveBeenCalledWith(false);
    expect(setMHH).not.toHaveBeenCalled();
    expect(setMMM).not.toHaveBeenCalled();
    screen.unmount();
  });
});
