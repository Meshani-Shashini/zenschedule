const PRIVATE_REMINDER_KINDS = new Set(["reminder", "medication"]);

export const reminderNotificationContent = (
  { kind, title, body },
  hideDetailsOnLockScreen = true,
) => {
  if (hideDetailsOnLockScreen && PRIVATE_REMINDER_KINDS.has(String(kind).toLowerCase())) {
    return { title: "ZenSchedule", body: "You have a reminder" };
  }
  return { title, body: body || "" };
};
