import { getImage, listImageIds } from "./imageStore";
import { LS_KEY, readJson } from "./storage";

export const collectBackup = async (saved = readJson(LS_KEY, {})) => {
  const ids = await listImageIds();
  const records = await Promise.all(ids.map(async (id) => [id, await getImage(id)]));
  const images = Object.fromEntries(records.filter(([, dataUrl]) => dataUrl));
  return { ...saved, images };
};
