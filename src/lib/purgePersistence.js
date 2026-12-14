export const persistPurgeResult = async (result, { persist, deleteImage }) => {
  await persist(result.state);
  return Promise.all(result.imageIdsToDelete.map(async (id) => ({
    id,
    deleted: await deleteImage(id),
  })));
};
