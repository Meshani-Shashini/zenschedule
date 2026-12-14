export const requestSyncLock = (operation, lockManager = globalThis.navigator?.locks) => {
  if (typeof operation !== "function") throw new TypeError("A sync operation is required.");
  if (lockManager && typeof lockManager.request === "function") {
    return lockManager.request("zs-sync", operation);
  }
  return operation();
};
