export const MAX_BACKUP_SIZE_BYTES = 8 * 1024 * 1024;

export const readBackupFile = async (file) => {
  if (!file || !Number.isFinite(file.size) || file.size > MAX_BACKUP_SIZE_BYTES) {
    throw new Error("Backup file exceeds the 8 MB size limit.");
  }
  return file.text();
};

export const collectBackup = (saved) => {
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
    throw new TypeError("Backup collection requires an in-memory saved-state object.");
  }
  return { ...saved };
};

export const validateBackupData = (backup) => {
  const invalidBackup = () => Object.assign(
    new TypeError("That isn't a valid ZenSchedule backup."),
    { code: "INVALID_BACKUP" },
  );
  if (!backup || typeof backup !== "object" || Array.isArray(backup) ||
      !Number.isSafeInteger(backup.version) || backup.version < 1 ||
      !Array.isArray(backup.extras) || !Array.isArray(backup.backlog)) {
    throw invalidBackup();
  }
  for (const key of ["medications", "ledger", "habits", "goals", "notifLog", "checks", "notifs", "vitals"]) {
    if (key in backup && !Array.isArray(backup[key])) throw invalidBackup();
  }
  return backup;
};
