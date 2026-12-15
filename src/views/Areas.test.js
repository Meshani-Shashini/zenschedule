import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CalendarClock, Check, Eye, LayoutGrid, List, Pencil, Search } from "lucide-react";
import { Areas, AreaControls } from "./Areas";

const C = {
  bg: "var(--bg)",
  blue: "var(--blue)",
  card: "var(--card)",
  em: "var(--em)",
  line: "var(--line)",
  red: "var(--red)",
  t1: "var(--t1)",
  t2: "var(--t2)",
  t3: "var(--t3)",
};

const callbacks = {
  addTx: vi.fn(),
  carryTaskToToday: vi.fn(),
  completeTask: vi.fn(),
  openDeleteChoice: vi.fn(),
  openEd: vi.fn(),
  payCredit: vi.fn(),
  setArea: vi.fn(),
  setBudget: vi.fn(),
  setBudEdit: vi.fn(),
  setCompact: vi.fn(),
  setCpAmt: vi.fn(),
  setLedger: vi.fn(),
  setRcView: vi.fn(),
  setSecs: vi.fn(),
  setTxf: vi.fn(),
  skipTask: vi.fn(),
  startSnack: vi.fn(),
  toggleDone: vi.fn(),
};

const renderAreas = (compact, overrides = {}) => renderToStaticMarkup(createElement(Areas, {
  data: {
    C,
    CREDIT_LIMIT: 1000,
    areaList: [{
      id: "PT001",
      title: "Prepare weekly report",
      cat: "Personal",
      date: "2026-12-16",
      t: 600,
      pri: "High",
      notes: "Review and summarize the latest updates.",
    }],
    areaTiles: [],
    baseCur: "USD",
    bPct: 0,
    budget: 0,
    budEdit: false,
    cPct: 0,
    compact,
    cpAmt: "",
    credUsed: 0,
    done: {},
    fRows: [],
    fm: String,
    fmt: (time) => `${Math.floor(time / 60)}:00`,
    isLocked: () => false,
    ledger: [],
    net: 0,
    nowMin: 600,
    off: { Finance: true },
    priBadge: () => createElement("span", { className: "test-priority" }, "Priority"),
    q: "",
    selArea: null,
    skipped: {},
    shoppingRows: [],
    todayNow: "2026-12-15",
    totExp: 0,
    totInc: 0,
    txf: { inc: false, credit: false, name: "", qty: "", unit: "each", amt: "" },
    ...overrides,
  },
  actions: { CalendarClock, Check, Pencil, ...callbacks },
}));

describe("Areas task layout", () => {
  it("renders distinct card and compact structures", () => {
    const cards = renderAreas(false);
    expect(cards).toContain('data-layout="card"');
    expect(cards).toContain("zs-area-task-card");
    expect(cards).toContain("zs-area-task-meta");
    expect(cards).toContain("zs-area-task-schedule-row");
    expect(cards).toContain("zs-area-task-notes");
    expect(cards).toContain("zs-area-task-actions");
    expect(cards).not.toContain("zs-area-task-compact-row");

    const compact = renderAreas(true);
    expect(compact).toContain('data-layout="compact"');
    expect(compact).toContain("zs-area-task-compact-row");
    expect(compact).not.toContain("zs-area-task-card");
    expect(compact).not.toContain("zs-area-task-actions");
    expect(compact).not.toContain(">Complete</span>");
  });

  it("keeps completed cards compact and omits their actions", () => {
    const completed = renderAreas(false, { done: { PT001: "2026-12-15" } });
    expect(completed).toContain("zs-area-task-card--done");
    expect(completed).toContain("line-through");
    expect(completed).toContain("zs-area-task-status--done");
    expect(completed).not.toContain("zs-area-task-actions");
  });

  it("marks the selected layout toggle with aria-pressed", () => {
    const markup = renderToStaticMarkup(createElement(AreaControls, {
      data: { C, areaTiles: [], compact: true, q: "", selArea: null, sortBy: "time" },
      actions: {
        Eye,
        LayoutGrid,
        List,
        Search,
        setArea: vi.fn(),
        setCompact: vi.fn(),
        setQ: vi.fn(),
        setSecs: vi.fn(),
        setSortBy: vi.fn(),
      },
    }));

    expect(markup).toContain('aria-label="Compact view" aria-pressed="true"');
    expect(markup).toContain('aria-label="Card view" aria-pressed="false"');
  });
});
