import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HistorySheet } from "../components/HistorySheet";
import { createTombstonedCollection } from "../lib/tombstones";
import { appendNotificationLogRows, setBrowserNotificationEnabled } from "./useNotifications";

const makeHarness = (initialItems, clock) => {
  let rawItems = initialItems;
  let collection;
  const setRawItems = (update) => {
    rawItems = typeof update === "function" ? update(rawItems) : update;
    collection = createTombstonedCollection(rawItems, setRawItems, clock);
  };
  collection = createTombstonedCollection(rawItems, setRawItems, clock);
  return { get current() { return collection; } };
};

describe("notification tombstones", () => {
  it("creates, deletes, and undoes notifications through the tombstone setter", () => {
    const clock = vi.fn().mockReturnValue(100);
    const state = makeHarness([], clock);

    state.current.set((items) => [...items, { id: "notification-1", title: "Call" }]);
    expect(state.current.items).toEqual([
      { id: "notification-1", title: "Call", updatedAt: 100, deleted: false },
    ]);

    state.current.set((items) => items.filter((item) => item.id !== "notification-1"));
    expect(state.current.items).toEqual([]);
    expect(state.current.rawItems).toEqual([
      { id: "notification-1", title: "Call", updatedAt: 100, deleted: true },
    ]);

    clock.mockReturnValue(200);
    state.current.set((items) => [...items, state.current.rawItems[0]]);
    expect(state.current.items).toEqual([
      { id: "notification-1", title: "Call", updatedAt: 200, deleted: false },
    ]);
  });

  describe("browser notification toggle", () => {
    it("enables when permission is already granted", async () => {
      const requestPermission = vi.fn();
      await expect(setBrowserNotificationEnabled({
        enabled: true,
        permission: "granted",
        requestPermission,
        clearTriggers: vi.fn(),
      })).resolves.toEqual({ enabled: true, permission: "granted" });
      expect(requestPermission).not.toHaveBeenCalled();
    });

    it("clears browser triggers when turned off", async () => {
      const clearTriggers = vi.fn().mockResolvedValue();
      await expect(setBrowserNotificationEnabled({
        enabled: false,
        permission: "granted",
        requestPermission: vi.fn(),
        clearTriggers,
      })).resolves.toEqual({ enabled: false, permission: "granted" });
      expect(clearTriggers).toHaveBeenCalledOnce();
    });

    it("does not request or enable a denied permission", async () => {
      const requestPermission = vi.fn();
      await expect(setBrowserNotificationEnabled({
        enabled: true,
        permission: "denied",
        requestPermission,
        clearTriggers: vi.fn(),
      })).resolves.toEqual({ enabled: false, permission: "denied" });
      expect(requestPermission).not.toHaveBeenCalled();
    });
  });

  it("does not recreate a missed log with a key already present in a tombstone", () => {
    const tombstone = {
      id: "missed-event-1",
      key: "event-1",
      updatedAt: 100,
      deleted: true,
    };

    expect(appendNotificationLogRows([], [{
      id: "missed-event-1",
      key: "event-1",
      title: "Reminder",
    }], [tombstone])).toEqual([]);
  });

  it("shows active history rows and hides tombstones", () => {
    const state = makeHarness([
      { id: "active", d: "2026-12-13", title: "Active reminder", kind: "Task", at: "09:00", deleted: false },
      { id: "deleted", d: "2026-12-13", title: "Deleted reminder", kind: "Task", at: "10:00", deleted: true },
    ], () => 200);
    const markup = renderToStaticMarkup(createElement(HistorySheet, {
      open: true,
      tasks: [],
      done: {},
      notifications: state.current.items,
      today: "2026-12-14",
      formatTime: (time) => time,
      formatDate: (date) => date,
      filter: "a",
      setFilter: vi.fn(),
      onDelete: vi.fn(),
      onClose: vi.fn(),
    }));

    expect(markup).toContain("Active reminder");
    expect(markup).not.toContain("Deleted reminder");
  });

  it("retains 100 active log rows without discarding existing or retention tombstones", () => {
    const tombstones = Array.from({ length: 5 }, (_, index) => ({
      id: "removed-" + index,
      updatedAt: index + 1,
      deleted: true,
    }));
    const active = Array.from({ length: 100 }, (_, index) => ({
      id: "active-" + index,
      updatedAt: 10,
      deleted: false,
    }));
    const state = makeHarness([...active, ...tombstones], () => 20);
    const addition = { id: "active-new", title: "New entry" };

    state.current.set((items) => appendNotificationLogRows(items, [addition], state.current.rawItems));

    expect(state.current.items).toHaveLength(100);
    expect(state.current.items[0].id).toBe("active-1");
    expect(state.current.items[99]).toMatchObject({ id: "active-new", updatedAt: 20, deleted: false });
    expect(state.current.rawItems.filter((item) => item.deleted === true)).toHaveLength(6);
    expect(state.current.rawItems).toEqual(expect.arrayContaining(tombstones));
    expect(state.current.rawItems).toContainEqual({
      id: "active-0",
      updatedAt: 20,
      deleted: true,
    });
  });

  it("reactivates a deleted history row with a fresh timestamp on undo", () => {
    const original = {
      id: "history-1",
      key: "event-1",
      title: "Reminder",
      updatedAt: 100,
      deleted: false,
    };
    const clock = vi.fn().mockReturnValueOnce(200).mockReturnValueOnce(300);
    const state = makeHarness([original], clock);

    state.current.set((items) => items.filter((item) => item.id !== original.id));
    expect(state.current.rawItems[0]).toMatchObject({ deleted: true, updatedAt: 200 });

    state.current.set((items) => appendNotificationLogRows(items, [original]));
    expect(state.current.items[0]).toMatchObject({ deleted: false, updatedAt: 300 });
  });

  it("preserves legacy numeric notification-log IDs", () => {
    const state = makeHarness([{ id: 1_700_000_000_000, key: "legacy", title: "Reminder" }], () => 200);

    state.current.set((items) => items.filter((item) => item.key !== "legacy"));

    expect(state.current.rawItems[0]).toMatchObject({
      id: 1_700_000_000_000,
      deleted: true,
      updatedAt: 200,
    });
  });
});
