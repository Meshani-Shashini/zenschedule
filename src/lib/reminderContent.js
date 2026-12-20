const PRIVATE_REMINDER_KINDS = new Set(["reminder", "medication"]);

export const reminderNotificationContent = (
  { kind, title, body },
  hideDetailsOnLockScreen = true,
  hideTaskNotesOnLockScreen = true,
) => {
  const normalizedKind = String(kind).toLowerCase();
  const hide = normalizedKind === "task"
    ? hideTaskNotesOnLockScreen
    : hideDetailsOnLockScreen && PRIVATE_REMINDER_KINDS.has(normalizedKind);
  if (hide) {
    return { title: "ZenSchedule", body: "You have a reminder" };
  }
  return { title, body: body || "" };
};
