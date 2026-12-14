const OFFLINE_WARNING_MS = 60 * 24 * 60 * 60 * 1000;

const nonNegativeCount = (value) =>
  Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;

const rejectedCount = (value) =>
  Array.isArray(value) ? value.length : nonNegativeCount(value);

export const deriveDriveSyncStatus = ({ lastSyncedAt, lastResult, now = Date.now() } = {}) => {
  const validLastSync = Number.isFinite(lastSyncedAt) && lastSyncedAt > 0;
  const hasResult = lastResult && typeof lastResult === "object";
  const defaultMessage = lastResult?.status === "synced"
    ? "Sync completed"
    : lastResult?.status === "error"
      ? "Sync failed"
      : "No sync run yet";
  const message = typeof lastResult?.message === "string" && lastResult.message
    ? lastResult.message
    : defaultMessage;
  const lastResultMessage = lastResult?.status === "synced"
    ? `Success — ${message}`
    : lastResult?.status === "error"
      ? `Error — ${message}`
      : message;

  return {
    lastSuccessfulSyncAt: validLastSync ? lastSyncedAt : null,
    lastResultMessage,
    pulled: hasResult ? nonNegativeCount(lastResult.pulled) : 0,
    pushed: hasResult ? nonNegativeCount(lastResult.pushed) : 0,
    rejected: hasResult ? rejectedCount(lastResult.rejected) : 0,
    showOfflineWarning: validLastSync &&
      Number.isFinite(now) &&
      now >= lastSyncedAt &&
      now - lastSyncedAt > OFFLINE_WARNING_MS,
  };
};
