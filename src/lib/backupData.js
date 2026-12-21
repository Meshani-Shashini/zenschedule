import { getImage, listImageIds } from "./imageStore";

export const MAX_BACKUP_SIZE_BYTES = 8 * 1024 * 1024;

export const readBackupFile = async (file) => {
  if (!file || !Number.isFinite(file.size) || file.size > MAX_BACKUP_SIZE_BYTES) {
    throw new Error("Backup file exceeds the 8 MB size limit.");
  }
  return file.text();
};

export const collectBackup = async (saved) => {
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
    throw new TypeError("Backup collection requires an in-memory saved-state object.");
  }
  const ids = await listImageIds();
  const records = await Promise.all(ids.map(async (id) => [id, await getImage(id)]));
  const images = Object.fromEntries(records.filter(([, dataUrl]) => dataUrl));
  return { ...saved, images };
};
