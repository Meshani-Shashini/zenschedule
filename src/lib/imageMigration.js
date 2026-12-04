import { deleteImage, getImage, putImage } from "./imageStore";

const IMAGE_FIELDS = ["rcpt", "img"];

const migrateItemImage = async (item) => {
  if (!item || typeof item !== "object" || item.receiptId) return { item, success: true };
  const field = IMAGE_FIELDS.find((key) => typeof item[key] === "string" && item[key]);
  if (!field) return { item, success: true };

  const receiptId = item.id || `legacy-image-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const dataUrl = item[field];
  try {
    if (!(await putImage(receiptId, dataUrl))) return { item, success: false };
    if ((await getImage(receiptId)) !== dataUrl) {
      await deleteImage(receiptId);
      return { item, success: false };
    }

    const migrated = { ...item, receiptId };
    delete migrated[field];
    return { item: migrated, success: true };
  } catch {
    await deleteImage(receiptId);
    return { item, success: false };
  }
};

export const migrateImages = async (saved) => {
  if (!saved || typeof saved !== "object" || saved.imagesMigrated === true) return saved;

  let success = true;
  const migrated = { ...saved };
  for (const key of ["extras", "backlog"]) {
    if (!Array.isArray(saved[key])) continue;
    const results = await Promise.all(saved[key].map(migrateItemImage));
    migrated[key] = results.map((result) => result.item);
    if (results.some((result) => !result.success)) success = false;
  }
  migrated.imagesMigrated = success;
  return migrated;
};
