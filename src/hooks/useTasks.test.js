import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HistorySheet } from "../components/HistorySheet";
import { parse } from "../lib/parse";
import { scheduledTaskReminderCandidates } from "../lib/reminders";
import { useDataExport } from "./useDataExport";
import { useTasks } from "./useTasks";

const renderTasks = (saved) => {
  let state;
  const Probe = () => {
    state = useTasks({
      saved,
      selectedDate: "2026-12-14",
      categories: ["Personal", "Official", "Home"],
      formatTime: (minutes) => String(minutes),
      parseCommand: parse,
      defaultCurrency: "USD",
    });
    return null;
  };
  renderToStaticMarkup(createElement(Probe));
  return state;
};

describe("useTasks tombstone boundary", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("uses active rows for agenda counts, reminders, history, and exports", () => {
    vi.stubGlobal("localStorage", {
      getItem: (key) => key === "zs_device_id" ? "a3f0" : null,
      setItem: vi.fn(),
    });
    const saved = {
      extras: [
        { id: "PT010-a3f0", cat: "Personal", title: "Today's active task", date: "2026-12-14", t: 540, updatedAt: 10, deleted: false },
        { id: "OT011-a3f0", cat: "Official", title: "Past active task", date: "2026-12-13", t: 600, updatedAt: 11, deleted: false },
        { id: "PT099-a3f0", cat: "Personal", title: "Deleted past task", date: "2026-12-12", t: 660, updatedAt: 12, deleted: true },
      ],
      backlog: [
        { id: "BK001-a3f0", cat: "Home", title: "Active backlog item", updatedAt: 13, deleted: false },
        { id: "BK099-a3f0", cat: "Home", title: "Deleted backlog item", updatedAt: 14, deleted: true },
      ],
      done: { "PT099-a3f0": "2026-12-12" },
      skipped: {},
      off: {},
    };

    const state = renderTasks(saved);

    expect(state.extras.map((item) => item.id)).toEqual(["PT010-a3f0", "OT011-a3f0"]);
    expect(state.backlog.map((item) => item.id)).toEqual(["BK001-a3f0"]);
    expect(state.rawExtras).toEqual(saved.extras);
    expect(state.rawBacklog).toEqual(saved.backlog);
    expect(state.todayTasks.map((item) => item.id)).toEqual(["PT010-a3f0"]);
    expect(state.agendaCats.find(([category]) => category === "Personal")).toEqual(["Personal", 1, 1]);
    expect(state.allItems.map((item) => item.id)).not.toContain("PT099-a3f0");
    expect(state.nextTaskId("PT")).toMatch(/^PT100-a3f0$/);

    const reminderCandidates = scheduledTaskReminderCandidates(
      state.rawExtras,
      state.done,
      state.skipped,
      state.off,
    );
    expect(reminderCandidates.map(({ task }) => task.id)).toEqual(["PT010-a3f0", "OT011-a3f0"]);

    const historyMarkup = renderToStaticMarkup(createElement(HistorySheet, {
      open: true,
      tasks: state.extras,
      done: state.done,
      notifications: [],
      today: "2026-12-14",
      formatTime: (minutes) => String(minutes),
      formatDate: (date) => date,
      filter: "a",
      setFilter: vi.fn(),
      onDelete: vi.fn(),
      onClose: vi.fn(),
    }));
    expect(historyMarkup).toContain("Past active task");
    expect(historyMarkup).not.toContain("Deleted past task");

    const exportProps = {
      tasks: state.tasks,
      backlog: state.backlog,
      done: state.done,
      skipped: state.skipped,
      todayNow: "2026-12-14",
      nowMin: 540,
      fmt: (minutes) => String(minutes),
      baseCur: "USD",
      isPaid: () => false,
      fRows: [],
      totInc: 0,
      totExp: 0,
      monthKey: "2026-12",
      net: 0,
      budget: 0,
      doses: [],
      DAYS: [],
      freq: {},
      taken: {},
      consultState: {},
      taskStatus: () => "Pending",
      flash: vi.fn(),
      setExp: vi.fn(),
    };
    let exporter;
    const ExportProbe = () => {
      exporter = useDataExport(exportProps);
      return null;
    };
    renderToStaticMarkup(createElement(ExportProbe));
    const exportRows = exporter.buildRows().sched.flat().join(" ");
    expect(exportRows).toContain("Past active task");
    expect(exportRows).toContain("Active backlog item");
    expect(exportRows).not.toContain("Deleted past task");
    expect(exportRows).not.toContain("Deleted backlog item");
  });
});
