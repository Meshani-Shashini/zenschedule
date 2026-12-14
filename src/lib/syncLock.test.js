import { describe, expect, it, vi } from "vitest";
import { requestSyncLock } from "./syncLock";

describe("requestSyncLock", () => {
  it("uses the shared zs-sync lock when the LockManager is available", async () => {
    const operation = vi.fn(async () => "synced");
    const locks = { request: vi.fn((_name, callback) => callback()) };

    await expect(requestSyncLock(operation, locks)).resolves.toBe("synced");
    expect(locks.request).toHaveBeenCalledWith("zs-sync", operation);
  });

  it("runs the operation directly when locks are unavailable", async () => {
    const operation = vi.fn(async () => "guarded");

    await expect(requestSyncLock(operation, null)).resolves.toBe("guarded");
    expect(operation).toHaveBeenCalledOnce();
  });
});
