import { beforeEach, describe, expect, it, vi } from "vitest";

const { deleteRow, insertRow, query, updateRow } = vi.hoisted(() => ({
  deleteRow: vi.fn(),
  insertRow: vi.fn(),
  query: vi.fn(),
  updateRow: vi.fn(),
}));

vi.mock("./db", () => ({ deleteRow, insertRow, query, updateRow }));

import {
  applyDoseCompletionAction,
  applyTaskCompletionAction,
  completionActionForTimeout,
  readCompletionPolicy,
  scheduleCompletionTimeout,
  writeCompletionPolicy,
} from "./completionPolicy";

beforeEach(() => vi.resetAllMocks());

describe("completion policy lifecycle", () => {
  it("reads only supported configured policies and defaults safely", async () => {
    query.mockResolvedValueOnce([{ config_value: "ARCHIVE" }]).mockResolvedValueOnce([{ config_value: "UNKNOWN" }]);
    await expect(readCompletionPolicy()).resolves.toBe("ARCHIVE");
    await expect(readCompletionPolicy()).resolves.toBe("PROMPT");
    expect(completionActionForTimeout("HARD_PURGE")).toBe("DELETE");
    expect(completionActionForTimeout("ARCHIVE")).toBe("KEEP");
    expect(completionActionForTimeout("PROMPT")).toBe("KEEP");
  });

  it("applies task undo, delete, and archive actions through the journaled repositories", async () => {
    await applyTaskCompletionAction("task-1", "UNDO");
    await applyTaskCompletionAction("task-1", "DELETE");
    await applyTaskCompletionAction("task-1", "KEEP", 123);
    expect(updateRow).toHaveBeenNthCalledWith(1, "dynamic_tasks", "id", "task-1", {
      is_completed: 0,
      completed_at: null,
    });
    expect(deleteRow).toHaveBeenCalledWith("dynamic_tasks", "id", "task-1");
    expect(updateRow).toHaveBeenLastCalledWith("dynamic_tasks", "id", "task-1", {
      is_archived: 1,
      is_completed: 1,
      completed_at: 123,
    });
  });

  it("undoes an unarchived dose and restores its stock", async () => {
    query.mockResolvedValueOnce([{ medication_id: "med-1", status: "TAKEN", is_archived: 0 }])
      .mockResolvedValueOnce([{ current_stock: 3 }]);
    await applyDoseCompletionAction("log-1", "UNDO", 5000);
    expect(updateRow).toHaveBeenCalledWith("medication_schedules", "id", "med-1", {
      current_stock: 4,
      updated_at: 5000,
    });
    expect(deleteRow).toHaveBeenCalledWith("medication_logs", "id", "log-1");
  });

  it("writes a selected policy and provides a cancellable four-second timeout", async () => {
    query.mockResolvedValueOnce([{ config_key: "completion_policy" }]);
    await writeCompletionPolicy("HARD_PURGE");
    expect(updateRow).toHaveBeenCalledWith("app_config", "config_key", "completion_policy", {
      config_value: "HARD_PURGE",
      updated_at: expect.any(Number),
    });
    vi.useFakeTimers();
    const callback = vi.fn();
    const cancel = scheduleCompletionTimeout(callback);
    vi.advanceTimersByTime(3999);
    expect(callback).not.toHaveBeenCalled();
    cancel();
    vi.advanceTimersByTime(1);
    expect(callback).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
