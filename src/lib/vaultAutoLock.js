export const VAULT_AUTO_LOCK_KEY = "zs_vault_auto_lock_minutes";
export const DEFAULT_VAULT_AUTO_LOCK_MINUTES = 5;
export const VAULT_AUTO_LOCK_OPTIONS = [1, 5, 10, 15, 30, 60];

export const normalizeVaultAutoLockMinutes = (value) => {
  const minutes = Number(value);
  return VAULT_AUTO_LOCK_OPTIONS.includes(minutes)
    ? minutes
    : DEFAULT_VAULT_AUTO_LOCK_MINUTES;
};

export const readVaultAutoLockMinutes = (storage = globalThis.localStorage) => {
  try {
    return normalizeVaultAutoLockMinutes(storage.getItem(VAULT_AUTO_LOCK_KEY));
  } catch {
    return DEFAULT_VAULT_AUTO_LOCK_MINUTES;
  }
};

export const createVisibilityAutoLockController = ({
  minutes = DEFAULT_VAULT_AUTO_LOCK_MINUTES,
  lock,
  now = Date.now,
  schedule = setTimeout,
  cancel = clearTimeout,
} = {}) => {
  if (typeof lock !== "function" || typeof now !== "function" ||
      typeof schedule !== "function" || typeof cancel !== "function") {
    throw new TypeError("Auto-lock requires lock, clock, and timer functions.");
  }

  const timeoutMs = normalizeVaultAutoLockMinutes(minutes) * 60 * 1000;
  let hiddenAt = null;
  let timer = null;

  const clearTimer = () => {
    if (timer !== null) cancel(timer);
    timer = null;
  };
  const checkDeadline = () => {
    timer = null;
    if (hiddenAt === null) return;
    const remaining = timeoutMs - (now() - hiddenAt);
    if (remaining > 0) {
      timer = schedule(checkDeadline, remaining);
      return;
    }
    hiddenAt = null;
    void lock();
  };
  const visibilityChanged = (hidden) => {
    if (hidden) {
      if (hiddenAt !== null) return;
      hiddenAt = now();
      timer = schedule(checkDeadline, timeoutMs);
      return;
    }
    if (hiddenAt === null) return;
    const expired = now() - hiddenAt >= timeoutMs;
    clearTimer();
    if (expired) checkDeadline();
    else hiddenAt = null;
  };

  return {
    visibilityChanged,
    dispose: () => {
      clearTimer();
      hiddenAt = null;
    },
  };
};
