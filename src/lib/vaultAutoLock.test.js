import { describe, expect, it, vi } from "vitest";
import {
  createVisibilityAutoLockController,
  DEFAULT_VAULT_AUTO_LOCK_MINUTES,
  normalizeVaultAutoLockMinutes,
  readVaultAutoLockMinutes,
  VAULT_AUTO_LOCK_KEY,
} from "./vaultAutoLock";

describe("vault auto-lock", () => {
  it("defaults to five minutes and accepts only supported intervals", () => {
    const storage = { getItem: vi.fn(() => null) };
    expect(DEFAULT_VAULT_AUTO_LOCK_MINUTES).toBe(5);
    expect(readVaultAutoLockMinutes(storage)).toBe(5);
    expect(readVaultAutoLockMinutes({ getItem: () => "15" })).toBe(15);
    expect(normalizeVaultAutoLockMinutes("15")).toBe(15);
    expect(normalizeVaultAutoLockMinutes("never")).toBe(5);
    expect(VAULT_AUTO_LOCK_KEY).toBe("zs_vault_auto_lock_minutes");
  });

  it("locks only after the configured hidden duration, including delayed visibility events", () => {
    let now = 0;
    const lock = vi.fn();
    const controller = createVisibilityAutoLockController({
      minutes: 5,
      lock,
      now: () => now,
      schedule: () => 1,
      cancel: vi.fn(),
    });

    controller.visibilityChanged(true);
    now = 5 * 60 * 1000 - 1;
    controller.visibilityChanged(false);
    expect(lock).not.toHaveBeenCalled();

    controller.visibilityChanged(true);
    now += 5 * 60 * 1000;
    controller.visibilityChanged(false);
    expect(lock).toHaveBeenCalledTimes(1);
    controller.dispose();
  });

  it("locks on the timer if the app remains hidden beyond the timeout", () => {
    let timerCallback;
    let now = 60_000;
    const lock = vi.fn();
    const controller = createVisibilityAutoLockController({
      minutes: 1,
      lock,
      now: () => now,
      schedule: (callback) => {
        timerCallback = callback;
        return 1;
      },
      cancel: vi.fn(),
    });

    controller.visibilityChanged(true);
    now += 60_000;
    timerCallback();

    expect(lock).toHaveBeenCalledTimes(1);
  });
});
