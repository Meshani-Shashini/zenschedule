import { describe, expect, it } from "vitest";
import { reminderNotificationContent } from "./reminderContent";

describe("reminderNotificationContent", () => {
  it("hides Health and medication reminder details by default", () => {
    expect(reminderNotificationContent({
      kind: "Reminder",
      title: "ZenSchedule · Reminder",
      body: "Take the prescribed tablets",
    })).toEqual({ title: "ZenSchedule", body: "You have a reminder" });
    expect(reminderNotificationContent({
      kind: "Medication",
      title: "ZenSchedule · Medication",
      body: "Blood pressure medicine",
    })).toEqual({ title: "ZenSchedule", body: "You have a reminder" });
  });

  it("preserves notification details when disabled or for non-health reminders", () => {
    const content = {
      kind: "Medication",
      title: "ZenSchedule · Medication",
      body: "Take medicine",
    };

    expect(reminderNotificationContent(content, false))
      .toEqual({ title: content.title, body: content.body });
    expect(reminderNotificationContent({ ...content, kind: "Task" }, true, false))
      .toEqual({ title: content.title, body: content.body });
  });

  it("can hide task notes independently", () => {
    const content = {
      kind: "Task",
      title: "ZenSchedule · Task",
      body: "Call the dentist",
    };
    expect(reminderNotificationContent(content, false, true))
      .toEqual({ title: "ZenSchedule", body: "You have a reminder" });
    expect(reminderNotificationContent(content, false, false))
      .toEqual({ title: content.title, body: content.body });
  });
});
