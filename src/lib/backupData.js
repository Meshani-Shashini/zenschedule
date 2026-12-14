import { getImage, listImageIds } from "./imageStore";

export const collectBackup = async (saved) => {
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
    throw new TypeError("Backup collection requires an in-memory saved-state object.");
  }
  const ids = await listImageIds();
  const records = await Promise.all(ids.map(async (id) => [id, await getImage(id)]));
  const images = Object.fromEntries(records.filter(([, dataUrl]) => dataUrl));
  return { ...saved, images };
};
